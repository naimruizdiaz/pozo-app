// Semáforo por días sin arreglar: lo importante es cuánto tarda en resolverse
type Fecha = { createdAt: string; status?: string | null }
export type Tier = 'verde' | 'amarillo' | 'rojo' | 'resuelto'

export function daysOpen(createdAt: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000))
}

export function tier(r: Fecha): Tier {
  if (r.status === 'resuelto') return 'resuelto'
  const d = daysOpen(r.createdAt)
  if (d <= 14) return 'verde'
  if (d <= 30) return 'amarillo'
  return 'rojo'
}

// Colores con contraste AA para el número blanco (o negro sobre el amarillo)
export const TIER_COLOR: Record<Tier, { bg: string; fg: string }> = {
  verde: { bg: '#1F7A45', fg: '#ffffff' },
  amarillo: { bg: '#F2B200', fg: '#1b1b1b' },
  rojo: { bg: '#C62E28', fg: '#ffffff' },
  resuelto: { bg: '#5B6878', fg: '#ffffff' },
}
