import type { Product } from '../types'

const STORAGE_KEY = 'monovault-catalog-cache-v1'
const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000 // 24 hours fallback window

export type CatalogSnapshot = {
  products: Product[]
  updatedAt: number
}

// In-memory RAM mirror for zero-parse reads during navigation
let memorySnapshot: CatalogSnapshot | null = null

export function readCatalogCache(): CatalogSnapshot | null {
  if (memorySnapshot) return memorySnapshot
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CatalogSnapshot>
    if (!Array.isArray(parsed.products) || typeof parsed.updatedAt !== 'number') return null
    if (Date.now() - parsed.updatedAt > MAX_CACHE_AGE_MS) return null
    memorySnapshot = { products: parsed.products, updatedAt: parsed.updatedAt }
    return memorySnapshot
  } catch {
    return null
  }
}

export function writeCatalogCache(products: Product[], updatedAt = Date.now()): void {
  memorySnapshot = { products, updatedAt }
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memorySnapshot))
  } catch {
    // Ignore storage quota or private-mode errors; RAM snapshot still works.
  }
}
