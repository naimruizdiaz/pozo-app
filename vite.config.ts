import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // MapLibre 6 carga su worker con una URL relativa: si Vite lo pre-empaqueta, se rompe
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
