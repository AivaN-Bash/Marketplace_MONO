import type { ApiItem, Product } from '../types'

const FALLBACK_COLORS = [{ name: 'Obsidian', hex: '#1E2229' }]

export const toProduct = (item: ApiItem): Product => ({
  id: item.id,
  title: item.title,
  description: item.description?.trim() || 'A considered essential designed for everyday use.',
  category: item.category || 'Uncategorized',
  price: item.priceCents / 100,
  stock: item.stockQty,
  badge: item.badge || undefined,
  featured: item.featured,
  image: item.imageUrl,
  tone: '#77716b',
  colors: item.colors && item.colors.length > 0 ? item.colors : FALLBACK_COLORS,
})
