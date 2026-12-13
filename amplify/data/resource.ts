import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { analizarFoto } from '../functions/analizar-foto/resource';
import { apoyarReporte } from '../functions/apoyar-reporte/resource';

const schema = a.schema({
  Report: a
    .model({
      photoKey: a.string().required(),
      lat: a.float().required(),
      lng: a.float().required(),
      category: a.enum(['bache', 'basura', 'luminaria', 'agua', 'inundada', 'arbol', 'otro']),
      urgency: a.enum(['baja', 'media', 'alta']),
      description: a.string(),
      status: a.enum(['abierto', 'en_proceso', 'resuelto']),
      supports: a.integer().default(0),
      address: a.string(),
    })
    .authorization((allow) => [
      // Anónimo: cualquiera ve y reporta, sin cuenta ni datos de quién reportó
      allow.guest().to(['read', 'create']),
      allow.authenticated().to(['read', 'create']),
    ]),

  Analysis: a.customType({
    category: a.string().required(),
    urgency: a.string().required(),
    description: a.string().required(),
    labels: a.string().array().required(),
    faces: a.integer().required(),
    blurred: a.boolean().required(),
    source: a.string().required(),
  }),

  supportReport: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('SupportResult'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(apoyarReporte)),

  SupportResult: a.customType({
    id: a.id().required(),
    supports: a.integer().required(),
    updatedAt: a.string().required(),
  }),

  // La foto ya está en S3: Rekognition + Bedrock proponen categoría, urgencia y descripción
  analyzePhoto: a
    .query()
    .arguments({ photoKey: a.string().required() })
    .returns(a.ref('Analysis'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(analizarFoto)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
