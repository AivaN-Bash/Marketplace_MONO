import { ArrowRight, Package, Plus, SlidersHorizontal } from 'lucide-react'
import type { Product } from '../../types'

type CatalogSectionProps = {
  isShopPage: boolean
  totalCount: number
  products: Product[]
  categories: string[]
  category: string
  sort: string
  inStockOnly: boolean
  loading: boolean
  error: string
  admin: boolean
  canAddToCart: (product: Product) => boolean
  onCategoryChange: (value: string) => void
  onSortChange: (value: string) => void
  onToggleInStock: () => void
  onSelect: (product: Product) => void
  onAdd: (product: Product) => void
  onBuyNow: (product: Product) => void
  onAddItem: () => void
}

export default function CatalogSection({
  isShopPage,
  totalCount,
  products,
  categories,
  category,
  sort,
  inStockOnly,
  loading,
  error,
  admin,
  canAddToCart,
  onCategoryChange,
  onSortChange,
  onToggleInStock,
  onSelect,
  onAdd,
  onBuyNow,
  onAddItem,
}: CatalogSectionProps) {
  return (
    <section className="catalog" id="catalog">
      <div className="catalog-heading">
        <div>
          <span className="section-kicker">
            {isShopPage ? `Shop / ${totalCount} Objects` : 'All Objects'}
          </span>
          <h2>{isShopPage ? 'Shop the Collection' : 'Marketplace'}</h2>
          <p className="section-subtitle">
            {isShopPage
              ? 'Find your next essential piece.'
              : 'Objects designed with quiet intent.'}
          </p>
        </div>

        <div className="catalog-tools">
          <div className="category-tabs" role="tablist" aria-label="Product categories">
            {categories.map((name) => (
              <button
                key={name}
                role="tab"
                aria-selected={category === name}
                className={category === name ? 'active' : ''}
                onClick={() => onCategoryChange(name)}
              >
                {name}
              </button>
            ))}
          </div>

          <label className="sort-button">
            <SlidersHorizontal size={14} />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
            >
              <option>Featured</option>
              <option>Low to high</option>
              <option>High to low</option>
            </select>
          </label>

          <button
            className={`stock-filter${inStockOnly ? ' active' : ''}`}
            aria-pressed={inStockOnly}
            onClick={onToggleInStock}
          >
            In stock
          </button>

          {admin && !isShopPage && (
            <button className="home-add-item" onClick={onAddItem}>
              <Plus size={15} /> Add item
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="catalog-status" role="alert">
          {error}
        </p>
      )}
      {loading && products.length === 0 && <p className="catalog-status">Loading products…</p>}
      {!loading && !error && products.length === 0 && (
        <p className="catalog-status">No products match your current filter.</p>
      )}

      <div className="catalog-grid">
        {products.map((product) => (
          <article className="catalog-card" key={product.id}>
            <div className="product-card-top">
              <div className="product-card-kickers">
                <span className="product-card-category">{product.category}</span>
                {product.featured && <span className="product-card-badge featured">Featured</span>}
                {product.badge && <span className="product-card-badge">{product.badge}</span>}
              </div>
              <span className={`product-stock${product.stock === 0 ? ' sold-out' : ''}`}>
                {product.stock === 0 ? 'Sold out' : 'In stock'}
              </span>
            </div>

            <button
              className="catalog-image"
              onClick={() => onSelect(product)}
              style={{ background: product.tone }}
              aria-label={`View ${product.title}`}
            >
              <img src={product.image} alt={product.title} />
              <span className="product-price-tag">${product.price}</span>
            </button>

            <div className="product-card-copy">
              <h3>{product.title}</h3>
              <p>{product.description}</p>
              <div className="product-shipping">
                <Package size={15} />
                <span>Shipping calculated at checkout</span>
              </div>
              <div className="product-card-actions">
                <button
                  className="product-add-button"
                  disabled={!canAddToCart(product)}
                  onClick={() => onAdd(product)}
                >
                  {product.stock === 0 ? 'Sold out' : 'Add to kit'}
                </button>
                <button
                  className="product-buy-button"
                  disabled={!canAddToCart(product)}
                  onClick={() => onBuyNow(product)}
                >
                  Buy with QR <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
