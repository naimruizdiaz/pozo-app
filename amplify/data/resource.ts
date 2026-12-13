import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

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
      allow.authenticated().to(['read']),
      allow.owner(),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
