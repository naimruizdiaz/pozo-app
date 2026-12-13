import { defineFunction } from '@aws-amplify/backend';

// Vive en el stack de datos porque necesita la tabla Report (evita dependencias circulares)
export const apoyarReporte = defineFunction({
  name: 'apoyar-reporte',
  entry: './handler.ts',
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
