import { useState } from 'react'
import { ShoppingBag, X } from 'lucide-react'
import type { Product } from '../types'
import DispatchOrderButton from './DispatchOrderButton'

function DemoQrCode() {
  const finders: [number, number][] = [
    [0, 0],
    [14, 0],
    [0, 14],
  ]
  const cells = Array.from({ length: 21 * 21 }, (_, index) => {
    const x = index % 21
    const y = Math.floor(index / 21)
    const origin = finders.find(
      ([left, top]) => x >= left && x < left + 7 && y >= top && y < top + 7,
    )
    let dark = (x * 7 + y * 11 + x * y * 3) % 17 < 8
    if (origin) {
      const dx = x - origin[0]
      const dy = y - origin[1]
      dark =
        dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
    }
    return (
      <span
        aria-hidden="true"
        className={dark ? 'demo-qr-cell dark' : 'demo-qr-cell'}
        key={index}
      />
    )
  })

  return (
    <div className="demo-qr-grid" role="img" aria-label="Mock QR graphic, not scannable">
      {cells}
    </div>
  )
}

export default function CartDrawer({
  cart,
  onClose,
  onRemove,
  onClear,
  onOrderComplete,
}: {
  cart: Product[]
  onClose: () => void
  onRemove: (index: number) => void
  onClear: () => void
  onOrderComplete: () => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [pendingOrderId, setPendingOrderId] = useState('')
  const total = cart.reduce((sum, product) => sum + product.price, 0)

  const checkout = async (): Promise<boolean> => {
    if (!email.trim() || cart.length === 0) return false
    setConfirmation('')
    try {
      const quantities = new Map<string, number>()
      cart.forEach((product) => {
        quantities.set(product.id, (quantities.get(product.id) ?? 0) + 1)
      })
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: email.trim(),
          items: Array.from(quantities, ([itemId, quantity]) => ({ itemId, quantity })),
        }),
      })
      if (response.status === 409) {
        await onOrderComplete()
        throw new Error('Some items no longer have enough stock. Review your bag and try again.')
      }
      if (!response.ok) throw new Error('Checkout could not be completed.')
      const order: { id: string } = await response.json()
      setPendingOrderId(String(order.id).slice(0, 8).toUpperCase())
      return true
    } catch (error) {
      setConfirmation(error instanceof Error ? error.message : 'Checkout failed.')
      return false
    }
  }

  const finishOrder = () => {
    if (pendingOrderId) {
      setConfirmation(`Order ${pendingOrderId} confirmed. No real payment was taken.`)
    }
    onClear()
    void onOrderComplete()
  }

  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside className="cart-drawer" onMouseDown={(event) => event.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span>Your selection</span>
            <h2>Bag / {String(cart.length).padStart(2, '0')}</h2>
          </div>
          <button aria-label="Close bag" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="drawer-items">
          {cart.length === 0 ? (
            <div className="empty-cart">
              <ShoppingBag size={30} />
              <p>{confirmation || 'Your bag is empty.'}</p>
            </div>
          ) : (
            cart.map((product, index) => (
              <div className="drawer-item" key={`${product.id}-${index}`}>
                <img src={product.image} alt="" />
                <div>
                  <strong>{product.title}</strong>
                  <span>{product.selectedColor ? `${product.selectedColor} · Qty 1` : 'Qty 1'}</span>
                </div>
                <b>${product.price}</b>
                <button aria-label={`Remove ${product.title}`} onClick={() => onRemove(index)}>
                  <X size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="drawer-total">
          <span>SUBTOTAL</span>
          <strong>${total}</strong>
        </div>

        {cart.length > 0 && (
          <section className="demo-payment">
            <DemoQrCode />
            <div className="demo-payment-copy">
              <span>MOCK CHECKOUT</span>
              <strong>Scan to simulate payment</strong>
              <p>This demo QR is not scannable. No real payment is processed.</p>
            </div>
          </section>
        )}

        {cart.length > 0 && (
          <label className="checkout-email">
            Email for order receipt
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
        )}

        <DispatchOrderButton
          label="Place order"
          doneLabel="Order Dispatched"
          disabled={cart.length === 0 || !email.trim()}
          onCheckout={checkout}
          onAnimationDone={finishOrder}
        />

        {confirmation && cart.length > 0 && <p className="checkout-status">{confirmation}</p>}
      </aside>
    </div>
  )
}
