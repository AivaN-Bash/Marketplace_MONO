import { Plus } from 'lucide-react'
import type { Product } from '../../types'
import InventoryRow from './InventoryRow'

type AdminInventoryProps = {
  inventory: Product[]
  featureUpdatingId: string | null
  onToggleFeatured: (product: Product) => void
  onAddItem: () => void
}

export default function AdminInventory({
  inventory,
  featureUpdatingId,
  onToggleFeatured,
  onAddItem,
}: AdminInventoryProps) {
  return (
    <section className="dashboard">
      <div className="dashboard-top">
        <div>
          <span className="section-kicker">Control · Stock</span>
          <h1>Inventory</h1>
          <p className="section-subtitle">Manage catalog pricing, stock levels, and featured items.</p>
        </div>
        <button className="admin-new-btn" onClick={onAddItem}>
          <Plus size={15} /> Add item
        </button>
      </div>

      <div className="inventory-page">
        <div className="inventory-head">
          <div>
            <span>ALL PRODUCTS</span>
            <strong>{inventory.length} items</strong>
          </div>
        </div>
        <div className="inventory-table">
          {inventory.map((product) => (
            <InventoryRow
              key={product.id}
              product={product}
              disabled={featureUpdatingId !== null}
              onToggleFeatured={onToggleFeatured}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
