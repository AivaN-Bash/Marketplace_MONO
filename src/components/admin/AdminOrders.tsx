import { Package } from 'lucide-react'

export default function AdminOrders() {
  return (
    <section className="dashboard">
      <div className="dashboard-top">
        <div>
          <span className="section-kicker">Sales · Log</span>
          <h1>Orders</h1>
          <p className="section-subtitle">Recent storefront checkouts and fulfillment activity.</p>
        </div>
      </div>

      <div className="orders-empty">
        <Package size={30} />
        <h2>No active orders</h2>
        <p>New storefront orders will appear here.</p>
      </div>
    </section>
  )
}
