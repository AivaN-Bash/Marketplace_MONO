import { useCallback, useEffect, useRef, useState } from 'react'
import { readCatalogCache, writeCatalogCache } from '../lib/catalogCache'
import { toProduct } from '../lib/products'
import type { ApiItem, Product } from '../types'

export function useCatalog() {
  const initial = useRef(readCatalogCache())
  const [products, setProducts] = useState<Product[]>(() => initial.current?.products ?? [])
  const [loading, setLoading] = useState(() => !initial.current?.products.length)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<number | null>(
    () => initial.current?.updatedAt ?? null,
  )

  const refreshProducts = useCallback(async () => {
    const hasCached = products.length > 0 || Boolean(readCatalogCache()?.products.length)
    if (!hasCached) setLoading(true)

    // Only surface the subtle "syncing" pill if the backend/Neon takes >350ms to respond.
    const slowTimer = window.setTimeout(() => {
      if (hasCached) setSyncing(true)
    }, 350)

    try {
      const response = await fetch('/api/items')
      if (!response.ok) throw new Error('The product catalog could not be loaded.')
      const items: ApiItem[] = await response.json()
      const mapped = items.map(toProduct)
      const headerTs = response.headers.get('X-Catalog-Updated-At')
      const updatedAt = headerTs ? Date.parse(headerTs) || Date.now() : Date.now()

      setProducts(mapped)
      setLastUpdated(updatedAt)
      setError('')
      writeCatalogCache(mapped, updatedAt)
    } catch (err) {
      if (!hasCached) {
        setError(
          err instanceof Error ? err.message : 'The product catalog could not be loaded.',
        )
      }
    } finally {
      window.clearTimeout(slowTimer)
      setLoading(false)
      setSyncing(false)
    }
  }, [products.length])

  useEffect(() => {
    void refreshProducts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { products, loading, syncing, error, lastUpdated, refreshProducts }
}
