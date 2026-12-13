// Nombre e ícono de cada categoría (los SVG están en public/icons)
export const CATEGORY_LABEL: Record<string, string> = {
  bache: 'Bache',
  basura: 'Basura',
  luminaria: 'Luz quemada',
  agua: 'Pérdida de agua',
  inundada: 'Calle inundada',
  arbol: 'Árbol caído',
  otro: 'Otro problema',
}

export const CATEGORY_ORDER = ['bache', 'basura', 'luminaria', 'agua', 'inundada', 'arbol', 'otro'] as const

export const categoryIcon = (c?: string | null) => `/icons/${c && c in CATEGORY_LABEL ? c : 'otro'}.svg`
