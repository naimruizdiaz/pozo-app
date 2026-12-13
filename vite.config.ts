import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // MapLibre 6 carga su worker con una URL relativa: si Vite lo pre-empaqueta, se rompe
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // En el build, empaquetar MapLibre rompe su worker. Se sirve tal cual desde /vendor
  // (lo copia scripts/copy-maplibre.mjs) y index.html lo mapea con un importmap.
  build: { rolldownOptions: { external: ['maplibre-gl'] } },
})
