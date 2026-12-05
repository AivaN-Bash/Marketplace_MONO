import { ChevronDown, Package, Plus, Users } from 'lucide-react'
import type { Product } from '../../types'
import InventoryRow from './InventoryRow'

type AdminOverviewProps = {
  inventory: Product[]
  featureUpdatingId: string | null
  onToggleFeatured: (product: Product) => void
  onAddItem: () => void
}

export default function AdminOverview({
  inventory,
  featureUpdatingId,
  onToggleFeatured,
  onAddItem,
}: AdminOverviewProps) {
  const totalStock = inventory.reduce((sum, item) => sum + item.stock, 0)

  return (
    <section className="dashboard">
      <div className="dashboard-top">
        <div>
          <span className="section-kicker">Performance · 7 Days</span>
          <h1>Overview</h1>
          <p className="section-subtitle">Store health and live inventory at a glance.</p>
        </div>
        <button className="date-button">
          May 12 — May 18 <ChevronDown size={14} />
        </button>
      </div>

      <div className="bento-grid">
        <article className="metric-card dark-card">
          <span>Active Sales</span>
          <strong>24</strong>
          <div className="trend">
            <b>+12.8%</b>
            <span>from last week</span>
          </div>
          <svg viewBox="0 0 320 80" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 68 C40 68,45 38,80 48 S130 58,155 28 S205 42,228 20 S275 31,320 8" />
          </svg>
        </article>

        <article className="metric-card">
          <span>Net Revenue</span>
          <strong>$18,420</strong>
          <div className="mini-bars" aria-hidden="true">
            {[45, 64, 38, 72, 58, 88, 67, 92, 74, 82].map((height, index) => (
              <i key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </article>

        <article className="metric-card">
          <span>Units Sold</span>
          <strong>186</strong>
          <div className="unit-progress" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((step) => (
              <i key={step} />
            ))}
          </div>
          <p>82% of monthly target · {totalStock} in stock</p>
        </article>

        <article className="metric-card gauge-card">
          <span>Store Score</span>
          <div className="gauge">
            <div className="gauge-ring">
              <strong>84</strong>
              <small>/100</small>
            </div>
          </div>
          <p>
            <b>Excellent</b>
            <span>Stock health</span>
          </p>
        </article>

        <article className="inventory-card">
          <div className="inventory-head">
            <div>
              <span>RECENT INVENTORY</span>
              <strong>Live stock ({inventory.length})</strong>
            </div>
            <button className="admin-new-btn" onClick={onAddItem}>
              <Plus size={15} /> Add item
            </button>
          </div>
          <div className="inventory-table">
            {inventory.slice(0, 5).map((product) => (
              <InventoryRow
                key={product.id}
                product={product}
                disabled={featureUpdatingId !== null}
                onToggleFeatured={onToggleFeatured}
              />
            ))}
          </div>
        </article>

        <article className="activity-card">
          <span>Activity</span>
          <div className="activity-item">
            <div className="activity-icon">
              <Package size={17} />
            </div>
            <p>
              <strong>14 orders</strong>
              <span>processed today</span>
            </p>
          </div>
          <div className="activity-item">
            <div className="activity-icon terracotta">
              <Users size={17} />
            </div>
            <p>
              <strong>38 visitors</strong>
              <span>converted this week</span>
            </p>
          </div>
        </article>
      </div>
    </section>
  )
}
