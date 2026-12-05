import { ArrowRight, Plus, X } from 'lucide-react'
import type { Product } from '../../types'

type ItemModalProps = {
  product: Product
  canAdd: boolean
  onClose: () => void
  onAdd: (product: Product) => void
  onBuy: (product: Product) => void
}

export default function ItemModal({ product, canAdd, onClose, onAdd, onBuy }: ItemModalProps) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="item-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" aria-label="Close product details" onClick={onClose}>
          <X size={18} />
        </button>
        <div className="modal-image">
          <img src={product.image} alt={product.title} />
        </div>
        <div className="modal-info">
          <span className="modal-category">{product.category}</span>
          <h2>{product.title}</h2>
          <p>{product.description}</p>
          <div className="spec-row">
            <span>STOCK</span>
            <strong>{product.stock} available</strong>
          </div>
          <div className="spec-row">
            <span>COLOR</span>
            <strong>Natural / Slate</strong>
          </div>
          <div className="modal-buy">
            <strong>${product.price}</strong>
            <div className="modal-buy-actions">
              <button disabled={!canAdd} onClick={() => onAdd(product)}>
                {product.stock === 0 ? 'Sold out' : 'Add to kit'} <Plus size={15} />
              </button>
              <button disabled={!canAdd} onClick={() => onBuy(product)}>
                Buy with QR <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
