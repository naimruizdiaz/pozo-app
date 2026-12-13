import { defineFunction } from '@aws-amplify/backend';

export const analizarFoto = defineFunction({
  name: 'analizar-foto',
  entry: './handler.ts',
  timeoutSeconds: 30,
  memoryMB: 512,
  environment: {
    MODEL_ID: 'us.amazon.nova-2-lite-v1:0',
  },
});
