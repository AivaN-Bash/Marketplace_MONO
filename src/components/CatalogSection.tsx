import { ArrowRight, Package, SlidersHorizontal } from 'lucide-react'
import type { Product } from '../types'
import FlowActionButton from './FlowActionButton'

type CatalogSectionProps = {
  isShopPage: boolean
  totalCount: number
  products: Product[]
  categories: string[]
  category: string
  sort: string
  inStockOnly: boolean
  loading: boolean
  syncing: boolean
  error: string
  admin: boolean
  canAddToCart: (product: Product) => boolean
  onCategoryChange: (value: string) => void
  onSortChange: (value: string) => void
  onToggleInStock: () => void
  onSelect: (product: Product) => void
  onAdd: (product: Product) => void
  onBuyNow: (product: Product) => void
  onNavigate: (path: string) => void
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
  syncing,
  error,
  admin,
  canAddToCart,
  onCategoryChange,
  onSortChange,
  onToggleInStock,
  onSelect,
  onAdd,
  onBuyNow,
  onNavigate,
}: CatalogSectionProps) {
  return (
    <section className="catalog" id="catalog">
      <div className="catalog-heading">
        <div>
          <div className="catalog-kicker-row">
            <span>{isShopPage ? `SHOP / ${totalCount} OBJECTS` : 'FEATURED SELECTION'}</span>
            {syncing && (
              <span className="sync-pill" aria-live="polite">
                <i /> Updating live stock…
              </span>
            )}
          </div>
          <h2 className="editorial-heading">
            {isShopPage ? 'SHOP THE COLLECTION' : 'FEATURED ITEMS'}
            <span className="script-accent">
              {isShopPage ? 'Find your next essential' : 'Curated by the studio'}
            </span>
          </h2>
        </div>

        <div className="catalog-tools">
          {isShopPage ? (
            <>
              <div className="category-tabs">
                {categories.map((n) => (
                  <button
                    key={n}
                    className={category === n ? 'active' : ''}
                    onClick={() => onCategoryChange(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <label className="sort-button">
                <SlidersHorizontal size={15} />
                <select value={sort} onChange={(e) => onSortChange(e.target.value)}>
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
            </>
          ) : (
            <>
              <FlowActionButton
                label="View all in shop"
                variant="slate"
                onClick={() => onNavigate('/shop')}
              />
              {admin && (
                <FlowActionButton
                  label="Manage featured"
                  variant="blush"
                  onClick={() => onNavigate('/admin')}
                />
              )}
            </>
          )}
        </div>
      </div>

      {error && <p role="alert">{error}</p>}

      {loading && products.length === 0 ? (
        <div className="catalog-grid">
          {Array.from({ length: 3 }, (_, i) => (
            <div className="catalog-card catalog-skeleton" key={i} aria-hidden="true" />
          ))}
        </div>
      ) : !error && products.length === 0 ? (
        <div className="featured-empty">
          <p>{isShopPage ? 'No products match your filter.' : 'No featured items selected yet.'}</p>
          {!isShopPage && (
            <FlowActionButton
              label="Browse full shop"
              variant="slate"
              onClick={() => onNavigate('/shop')}
            />
          )}
        </div>
      ) : (
        <div className="catalog-grid">
          {products.map((p) => (
            <article className="catalog-card" key={p.id}>
              <div className="product-card-top">
                <div className="product-card-kickers">
                  <span className="product-card-category">{p.category}</span>
                  {p.featured && <span className="product-card-badge featured">Featured</span>}
                  {p.badge && <span className="product-card-badge">{p.badge}</span>}
                </div>
                <span className={`product-stock${p.stock === 0 ? ' sold-out' : ''}`}>
                  {p.stock === 0 ? 'Sold out' : 'In stock'}
                </span>
              </div>
              <button
                className="catalog-image"
                onClick={() => onSelect(p)}
                style={{ background: p.tone }}
                aria-label={`View ${p.title}`}
              >
                <img src={p.image} alt={p.title} loading="lazy" />
                <span className="product-price-tag">${p.price}</span>
              </button>
              <div className="product-card-copy">
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                <div className="product-shipping">
                  <Package size={16} />
                  <span>Shipping calculated at checkout</span>
                </div>
                <div className="product-card-actions">
                  <button
                    className="product-add-button"
                    disabled={!canAddToCart(p)}
                    onClick={() => onAdd(p)}
                  >
                    {p.stock === 0 ? 'Sold out' : 'Add to bag'}
                  </button>
                  <button
                    className="product-buy-button"
                    disabled={!canAddToCart(p)}
                    onClick={() => onBuyNow(p)}
                  >
                    Buy with QR <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
