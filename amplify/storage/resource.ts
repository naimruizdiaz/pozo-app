import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'pozoFotos',
  access: (allow) => ({
    'reportes/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.authenticated.to(['read']),
    ],
  }),
});
