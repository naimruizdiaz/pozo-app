import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { analizarFoto } from '../functions/analizar-foto/resource';

const schema = a.schema({
  Report: a
    .model({
      photoKey: a.string().required(),
      lat: a.float().required(),
      lng: a.float().required(),
      category: a.enum(['bache', 'basura', 'luminaria', 'agua', 'arbol', 'otro']),
      urgency: a.enum(['baja', 'media', 'alta']),
      description: a.string(),
      status: a.enum(['abierto', 'en_proceso', 'resuelto']),
      supports: a.integer().default(0),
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
    source: a.string().required(),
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
