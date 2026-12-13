import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'pozoFotos',
  access: (allow) => ({
    // Fotos anónimas: la ruta no lleva ningún id de usuario
    'reportes/*': [
      allow.guest.to(['read', 'write']),
      allow.authenticated.to(['read', 'write']),
    ],
  }),
});
