import { Star } from 'lucide-react'
import type { Product } from '../../types'

type InventoryRowProps = {
  product: Product
  disabled: boolean
  onToggleFeatured: (product: Product) => void
}

export default function InventoryRow({ product, disabled, onToggleFeatured }: InventoryRowProps) {
  return (
    <div className="inventory-row">
      <img src={product.image} alt="" />
      <strong>{product.title}</strong>
      <span>{product.category}</span>
      <b>${product.price}</b>
      <span className={`stock-pill${product.stock === 0 ? ' empty' : ''}`}>
        {product.stock === 0 ? 'Out of stock' : `${product.stock} in stock`}
      </span>
      <button
        className={`feature-toggle${product.featured ? ' active' : ''}`}
        aria-label={`${product.featured ? 'Remove featured status from' : 'Feature'} ${product.title}`}
        aria-pressed={product.featured}
        title={product.featured ? 'Remove from homepage feature' : 'Feature on homepage'}
        disabled={disabled}
        onClick={() => onToggleFeatured(product)}
      >
        <Star size={14} fill={product.featured ? 'currentColor' : 'none'} />
        <span>{product.featured ? 'Featured' : 'Set feature'}</span>
      </button>
    </div>
  )
}
