import { defineBackend } from '@aws-amplify/backend';
import { Stack } from 'aws-cdk-lib';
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
