import { useEffect, useState } from 'react'
import { ArrowRight, ChevronDown, LayoutDashboard, Package, Plus, Zap } from 'lucide-react'
import { toProduct } from '../../lib/products'
import type { ApiItem, Product } from '../../types'
import AdminInventory from './AdminInventory'
import AdminItemEditor from './AdminItemEditor'
import AdminOrders from './AdminOrders'
import AdminOverview from './AdminOverview'

type AdminSection = 'Overview' | 'Inventory' | 'Orders' | 'Add Item'

type AdminDashboardProps = {
  initialSection: 'Overview' | 'Add Item'
  onStorefront: () => void
  onLogout: () => Promise<void>
}

const DOCK_ITEMS: { name: AdminSection; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Inventory', icon: Package },
  { name: 'Orders', icon: Zap },
  { name: 'Add Item', icon: Plus },
]

export default function AdminDashboard({
  initialSection,
  onStorefront,
  onLogout,
}: AdminDashboardProps) {
  const [active, setActive] = useState<AdminSection>(initialSection)
  const [inventory, setInventory] = useState<Product[]>([])
  const [inventoryError, setInventoryError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [featureUpdatingId, setFeatureUpdatingId] = useState<string | null>(null)

  const signOut = async () => {
    setLogoutError('')
    try {
      await onLogout()
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  useEffect(() => {
    let mounted = true
    const loadInventory = async () => {
      try {
        const response = await fetch('/api/admin/items', { credentials: 'include' })
        if (!response.ok) throw new Error('Inventory could not be loaded.')
        const items: ApiItem[] = await response.json()
        if (mounted) setInventory(items.map(toProduct))
      } catch (error) {
        if (mounted) {
          setInventoryError(
            error instanceof Error ? error.message : 'Inventory could not be loaded.',
          )
        }
      }
    }
    void loadInventory()
    return () => {
      mounted = false
    }
  }, [])

  const toggleFeatured = async (product: Product) => {
    const nextFeatured = !product.featured
    setFeatureUpdatingId(product.id)
    setInventoryError('')
    try {
      const response = await fetch(`/api/admin/items/${product.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: nextFeatured }),
      })
      if (!response.ok) throw new Error('Featured product could not be updated.')
      setInventory((current) =>
        current.map((item) => ({
          ...item,
          featured: item.id === product.id ? nextFeatured : nextFeatured ? false : item.featured,
        })),
      )
    } catch (error) {
      setInventoryError(
        error instanceof Error ? error.message : 'Featured product could not be updated.',
      )
    } finally {
      setFeatureUpdatingId(null)
    }
  }

  const handleCreated = (createdProduct: Product) => {
    setInventory((current) => [
      createdProduct,
      ...current.map((item) => ({
        ...item,
        featured: createdProduct.featured ? false : item.featured,
      })),
    ])
    setActive('Inventory')
  }

  return (
    <main className="admin">
      <header className="admin-header">
        <button className="brand admin-brand" onClick={onStorefront}>
          <span className="brand-mark">M</span>
          <span>MONO/VAULT</span>
        </button>

        <div className="admin-header-actions">
          <button className="admin-shop-link" onClick={onStorefront}>
            Visit shop <ArrowRight size={14} />
          </button>
          <div className="admin-title">
            <span>CONTROL ROOM</span>
            <strong>Good morning, Alex</strong>
          </div>
          <button
            className="profile"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut()}
          >
            <span>AJ</span>
            <ChevronDown size={14} />
          </button>
        </div>
      </header>

      {logoutError && (
        <p className="admin-error" role="alert">
          {logoutError}
        </p>
      )}
      {inventoryError && (
        <p className="admin-error" role="alert">
          {inventoryError}
        </p>
      )}

      {active === 'Add Item' && (
        <AdminItemEditor onCancel={() => setActive('Inventory')} onCreated={handleCreated} />
      )}
      {active === 'Inventory' && (
        <AdminInventory
          inventory={inventory}
          featureUpdatingId={featureUpdatingId}
          onToggleFeatured={(product) => void toggleFeatured(product)}
          onAddItem={() => setActive('Add Item')}
        />
      )}
      {active === 'Orders' && <AdminOrders />}
      {active === 'Overview' && (
        <AdminOverview
          inventory={inventory}
          featureUpdatingId={featureUpdatingId}
          onToggleFeatured={(product) => void toggleFeatured(product)}
          onAddItem={() => setActive('Add Item')}
        />
      )}

      <nav className="admin-dock" aria-label="Admin sections">
        {DOCK_ITEMS.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={active === name ? 'active' : ''}
            onClick={() => setActive(name)}
          >
            <Icon size={16} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </main>
  )
}
