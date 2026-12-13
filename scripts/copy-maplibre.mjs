// Copia MapLibre (módulo + worker) a public/vendor para servirlo sin empaquetar
import { cpSync, mkdirSync } from 'node:fs'
const src = 'node_modules/maplibre-gl/dist/'
mkdirSync('public/vendor', { recursive: true })
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs']) cpSync(src + f, 'public/vendor/' + f)
