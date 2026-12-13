import { defineBackend } from '@aws-amplify/backend';
import { Duration, Stack } from 'aws-cdk-lib';
import { Alarm, ComparisonOperator, Dashboard, GraphWidget, Metric, TreatMissingData } from 'aws-cdk-lib/aws-cloudwatch';
import { SnsAction } from 'aws-cdk-lib/aws-cloudwatch-actions';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { EmailSubscription } from 'aws-cdk-lib/aws-sns-subscriptions';
import { CfnAPIKey } from 'aws-cdk-lib/aws-location';
import {
  AwsCustomResource,
  AwsCustomResourcePolicy,
  PhysicalResourceId,
} from 'aws-cdk-lib/custom-resources';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { analizarFoto } from './functions/analizar-foto/resource';
import { apoyarReporte } from './functions/apoyar-reporte/resource';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';

const backend = defineBackend({
  auth,
  data,
  storage,
  analizarFoto,
  apoyarReporte,
});

// Lambda de análisis: lee la foto del bucket, usa Rekognition y (si hay cuota) Bedrock
const analizar = backend.analizarFoto.resources.lambda;
const fotos = backend.storage.resources.bucket;
backend.analizarFoto.addEnvironment('FOTOS_BUCKET', fotos.bucketName);
fotos.grantReadWrite(analizar);

// El apoyo solo puede actualizar la tabla de reportes
const reportTable = backend.data.resources.tables['Report'];
reportTable.grantReadWriteData(backend.apoyarReporte.resources.lambda);
backend.apoyarReporte.addEnvironment('REPORT_TABLE', reportTable.tableName);
analizar.addToRolePolicy(
  new PolicyStatement({ actions: ['rekognition:DetectLabels', 'rekognition:DetectFaces'], resources: ['*'] }),
);
analizar.addToRolePolicy(
  new PolicyStatement({ actions: ['bedrock:InvokeModel'], resources: ['*'] }),
);

// Amazon Location Service: clave de solo lectura para el mapa y la dirección del reporte
const geoStack = backend.createStack('geo');
const region = Stack.of(geoStack).region;
const keyName = `pozo-mapa-${Stack.of(geoStack).stackName}`.slice(0, 100);

const mapKey = new CfnAPIKey(geoStack, 'PozoMapKey', {
  keyName,
  noExpiry: true,
  restrictions: {
    allowActions: ['geo-maps:*', 'geo-places:ReverseGeocode'],
    allowResources: [
      `arn:aws:geo-maps:${region}::provider/default`,
      `arn:aws:geo-places:${region}::provider/default`,
    ],
  },
});

// CloudFormation no devuelve el valor de la clave: se lee con DescribeKey
const describeKey = new AwsCustomResource(geoStack, 'PozoMapKeyValue', {
  onUpdate: {
    service: 'Location',
    action: 'describeKey',
    parameters: { KeyName: keyName },
    physicalResourceId: PhysicalResourceId.of(keyName),
  },
  policy: AwsCustomResourcePolicy.fromSdkCalls({ resources: [mapKey.attrArn] }),
});
describeKey.node.addDependency(mapKey);

backend.addOutput({
  custom: {
    mapRegion: region,
    mapApiKey: describeKey.getResponseField('Key'),
  },
});

// ---- Observabilidad (clase 11/12): alarmas a un tema SNS que avisa por mail + dashboard ----
// El mail no va en el repo (es público): se pasa como ALERT_EMAIL al desplegar.
const monitoring = backend.createStack('monitoreo');
const alertas = new Topic(monitoring, 'PozoAlertas', { displayName: 'Pozo - alertas' });
if (process.env.ALERT_EMAIL) alertas.addSubscription(new EmailSubscription(process.env.ALERT_EMAIL));

const apiId = backend.data.resources.graphqlApi.apiId;
const fiveMin = Duration.minutes(5);
const appsync = (metricName: string, statistic = 'Sum') =>
  new Metric({ namespace: 'AWS/AppSync', metricName, dimensionsMap: { GraphQLAPIId: apiId }, statistic, period: fiveMin });

const lambdas = [
  { id: 'AnalizarFoto', fn: analizar, nombre: 'analizar-foto' },
  { id: 'ApoyarReporte', fn: backend.apoyarReporte.resources.lambda, nombre: 'apoyar-reporte' },
];

// Solo lo que importa: que falle una Lambda o que la API devuelva errores del servidor
for (const { id, fn, nombre } of lambdas) {
  new Alarm(monitoring, `${id}Errores`, {
    alarmName: `pozo-${nombre}-errores`,
    alarmDescription: `La Lambda ${nombre} falló al menos una vez en 5 minutos.`,
    metric: fn.metricErrors({ period: fiveMin }),
    threshold: 1,
    evaluationPeriods: 1,
    comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    treatMissingData: TreatMissingData.NOT_BREACHING,
  }).addAlarmAction(new SnsAction(alertas));
}
new Alarm(monitoring, 'ApiErrores5xx', {
  alarmName: 'pozo-api-errores-5xx',
  alarmDescription: 'La API de AppSync devolvió errores del servidor en 5 minutos.',
  metric: appsync('5XXError'),
  threshold: 1,
  evaluationPeriods: 1,
  comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
  treatMissingData: TreatMissingData.NOT_BREACHING,
}).addAlarmAction(new SnsAction(alertas));

const dashboard = new Dashboard(monitoring, 'PozoDashboard', { dashboardName: 'Pozo' });
dashboard.addWidgets(
  new GraphWidget({
    title: 'Fotos analizadas y errores',
    left: [analizar.metricInvocations({ period: fiveMin }), analizar.metricErrors({ period: fiveMin })],
    width: 12,
  }),
  new GraphWidget({
    title: 'Tiempo de análisis (p50 y p90)',
    left: [
      analizar.metricDuration({ period: fiveMin, statistic: 'p50' }),
      analizar.metricDuration({ period: fiveMin, statistic: 'p90' }),
    ],
    width: 12,
  }),
  new GraphWidget({
    title: 'API: pedidos y errores',
    left: [appsync('Latency', 'SampleCount'), appsync('4XXError'), appsync('5XXError')],
    width: 12,
  }),
  new GraphWidget({
    title: 'Apoyos ("A mí también me pasa")',
    left: [backend.apoyarReporte.resources.lambda.metricInvocations({ period: fiveMin })],
    width: 12,
  }),
);
