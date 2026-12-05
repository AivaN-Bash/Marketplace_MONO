import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Menu,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  UserRound,
  X,
} from 'lucide-react'
import AdminDashboard from './components/AdminDashboard'
import AdminLogin from './components/AdminLogin'
import CartDrawer from './components/CartDrawer'
import CustomerAccount from './components/CustomerAccount'
import { ItemModal } from './components/ProductDialogs'
import StorefrontHero from './components/StorefrontHero'
import { toProduct } from './lib/products'
import type { ApiItem, Customer, Product } from './types'
import './style.css'

export default function App() {
  const [route, setRoute] = useState(() => `${window.location.pathname}${window.location.search}`),
    [admin, setAdmin] = useState(false),
    [adminReady, setAdminReady] = useState(false),
    [customer, setCustomer] = useState<Customer | null>(null),
    [customerReady, setCustomerReady] = useState(false),
    [cartOpen, setCartOpen] = useState(false),
    [desktopShopOpen, setDesktopShopOpen] = useState(false),
    [mobileNavOpen, setMobileNavOpen] = useState(false),
    [selected, setSelected] = useState<Product | null>(null)
  const [inStockOnly, setInStockOnly] = useState(false)
  const [routePath, routeQuery = ''] = route.split('?')
  const isShopPage = routePath === '/shop'
  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path)
    setRoute(`${window.location.pathname}${window.location.search}`)
    setDesktopShopOpen(false)
    setMobileNavOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])
  const [products, setProducts] = useState<Product[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [cart, setCart] = useState<Product[]>(() => {
      try {
        return JSON.parse(localStorage.getItem('monovault-cart') || '[]')
      } catch {
        return []
      }
    }),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState('All'),
    [sort, setSort] = useState('Featured')
  useEffect(() => {
    const onPopState = () => setRoute(`${window.location.pathname}${window.location.search}`)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  useEffect(() => {
    let active = true
    fetch('/api/auth/customer/me', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) return null
        return (await response.json()) as Customer
      })
      .then((session) => {
        if (active) setCustomer(session)
      })
      .catch(() => {
        if (active) setCustomer(null)
      })
      .finally(() => {
        if (active) setCustomerReady(true)
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { credentials: 'include' })
      .then((response) => {
        if (active) setAdmin(response.ok)
      })
      .catch(() => {
        if (active) setAdmin(false)
      })
      .finally(() => {
        if (active) setAdminReady(true)
      })
    return () => {
      active = false
    }
  }, [])
  const refreshProducts = useCallback(async () => {
    setCatalogLoading(true)
    try {
      const response = await fetch('/api/items')
      if (!response.ok) throw new Error('The product catalog could not be loaded.')
      const items: ApiItem[] = await response.json()
      setProducts(items.map(toProduct))
      setCatalogError('')
    } catch (error) {
      setCatalogError(
        error instanceof Error ? error.message : 'The product catalog could not be loaded.',
      )
    } finally {
      setCatalogLoading(false)
    }
  }, [])
  useEffect(() => {
    void refreshProducts()
  }, [refreshProducts])
  useEffect(() => {
    localStorage.setItem('monovault-cart', JSON.stringify(cart))
  }, [cart])
  useEffect(() => {
    if (products.length === 0) return
    setCart((current) =>
      current
        .map((item) =>
          products.find((product) => product.id === item.id || product.title === item.title),
        )
        .filter((item): item is Product => item !== undefined),
    )
  }, [products])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelected(null)
        setCartOpen(false)
        setDesktopShopOpen(false)
        setMobileNavOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const visible = useMemo(() => {
    let list = products.filter(
      (p) =>
        (isShopPage || p.featured) &&
        (category === 'All' || p.category === category) &&
        (!inStockOnly || p.stock > 0) &&
        `${p.title} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
    )
    if (sort === 'Featured') {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured))
    }
    if (sort === 'Low to high') list = [...list].sort((a, b) => a.price - b.price)
    if (sort === 'High to low') list = [...list].sort((a, b) => b.price - a.price)
    return list
  }, [category, inStockOnly, isShopPage, products, query, sort])
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((product) => product.category))).sort()],
    [products],
  )
  const cartQuantity = (product: Product) => cart.filter((item) => item.id === product.id).length
  const canAddToCart = (product: Product) => cartQuantity(product) < product.stock
  const addToCart = (product: Product) =>
    setCart((current) =>
      current.filter((item) => item.id === product.id).length < product.stock
        ? [...current, product]
        : current,
    )
  const returnToStorefront = () => {
    void refreshProducts()
    navigate('/')
  }
  const buyNow = (product: Product) => {
    if (!canAddToCart(product)) return
    addToCart(product)
    setCartOpen(true)
  }
  const scrollToCatalog = () => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth'
    document.getElementById('catalog')?.scrollIntoView({ behavior, block: 'start' })
  }
  const logoutAdmin = async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    if (!response.ok) throw new Error('Could not sign out. Please try again.')
    setAdmin(false)
    returnToStorefront()
  }
  const logoutCustomer = async () => {
    const response = await fetch('/api/auth/customer/logout', {
      method: 'POST',
      credentials: 'include',
    })
    if (!response.ok) throw new Error('Could not sign out. Please try again.')
    setCustomer(null)
    navigate('/')
  }
  if (routePath === '/account') {
    if (!customerReady) {
      return (
        <main className="login-screen">
          <p>Checking your accountโ€ฆ</p>
        </main>
      )
    }
    return (
      <CustomerAccount
        customer={customer}
        onCancel={() => navigate('/')}
        onAdmin={() => navigate('/admin')}
        onSuccess={(profile) => {
          setCustomer(profile)
          navigate('/account')
        }}
        onLogout={logoutCustomer}
      />
    )
  }
  if (routePath === '/admin') {
    if (!adminReady) {
      return (
        <main className="login-screen">
          <p>Checking admin accessโ€ฆ</p>
        </main>
      )
    }
    if (admin) {
      return (
        <AdminDashboard
          initialSection={
            new URLSearchParams(routeQuery).get('section') === 'add-item' ? 'Add Item' : 'Overview'
          }
          onStorefront={returnToStorefront}
          onLogout={logoutAdmin}
        />
      )
    }
    return (
      <AdminLogin
        onCancel={() => navigate('/')}
        onCustomer={() => navigate('/account')}
        onSuccess={() => {
          setAdmin(true)
          navigate('/admin')
        }}
      />
    )
  }
  return (
    <main className={`storefront${isShopPage ? ' shop-page' : ''}`}>
      <nav className="pill-nav">
        <button className="brand" onClick={() => navigate('/')}>
          <span className="brand-mark">M</span>
          <span>MONO/VAULT</span>
        </button>
        <div
          className="nav-shop-group"
          onBlur={(event) => {
            if (
              !(event.relatedTarget instanceof Node) ||
              !event.currentTarget.contains(event.relatedTarget)
            ) {
              setDesktopShopOpen(false)
            }
          }}
        >
          <button
            className="nav-category"
            aria-expanded={desktopShopOpen}
            aria-controls="desktop-shop-menu"
            onClick={() => setDesktopShopOpen((open) => !open)}
          >
            {isShopPage ? 'Home' : 'Shop'}
            <ChevronDown size={14} className={desktopShopOpen ? 'rotated' : ''} />
          </button>
          <div className="desktop-shop-menu" id="desktop-shop-menu" hidden={!desktopShopOpen}>
            <button aria-current={!isShopPage ? 'page' : undefined} onClick={() => navigate('/')}>
              Home <ArrowRight size={16} />
            </button>
            <button
              aria-current={isShopPage ? 'page' : undefined}
              onClick={() => navigate('/shop')}
            >
              Shop <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <label className="nav-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items"
            aria-label="Search items"
          />
        </label>
        <button className="admin-trigger" onClick={() => navigate('/admin')}>
          {admin ? 'Dashboard' : 'Admin'}
        </button>
        <button className="account-trigger" onClick={() => navigate('/account')}>
          <UserRound size={15} />
          {customer ? 'Account' : 'Sign in'}
        </button>
        <button
          className="mobile-nav-toggle"
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileNavOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
        <button className="cart-trigger" onClick={() => setCartOpen(true)}>
          <ShoppingBag size={17} />
          <span>{cart.length}</span>
        </button>
        <div className="mobile-nav-menu" id="mobile-nav-menu" hidden={!mobileNavOpen}>
          <button onClick={() => navigate(isShopPage ? '/' : '/shop')}>
            {isShopPage ? 'Home' : 'Shop'} <ArrowRight size={16} />
          </button>
          <button onClick={() => navigate('/account')}>
            {customer ? 'My account' : 'Customer sign in'} <ArrowRight size={16} />
          </button>
          <button onClick={() => navigate('/admin')}>
            {admin ? 'Dashboard' : 'Admin'} <ArrowRight size={16} />
          </button>
        </div>
      </nav>
      {!isShopPage && (
        <StorefrontHero onScrollToCatalog={scrollToCatalog} />
      )}
      {!isShopPage && (
        <section className="rail-section">
          <div className="rail-heading">
            <div>
              <span>NEW ARRIVALS</span>
              <h2 className="editorial-heading">
                THE CURRENT EDIT <span className="script-accent">Fresh finds</span>
              </h2>
            </div>
            <div className="rail-controls">
              <button
                aria-label="Previous"
                onClick={() =>
                  document
                    .querySelector('.product-rail')
                    ?.scrollBy({ left: -320, behavior: 'smooth' })
                }
              >
                <ArrowLeft size={18} />
              </button>
              <button
                aria-label="Next"
                onClick={() =>
                  document
                    .querySelector('.product-rail')
                    ?.scrollBy({ left: 320, behavior: 'smooth' })
                }
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
          <div className="product-rail">
            {products.slice(0, 5).map((p, i) => (
              <article className="rail-card" key={p.id} onClick={() => setSelected(p)}>
                {p.badge && <span className="badge">{p.badge}</span>}
                <span className="rail-index">0{i + 1}</span>
                <img src={p.image} alt={p.title} />
                <div className="rail-meta">
                  <strong>{p.title}</strong>
                  <span>${p.price}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="catalog" id="catalog">
        <div className="catalog-heading">
          <div>
            <span>{isShopPage ? `SHOP / ${products.length} OBJECTS` : 'FEATURED SELECTION'}</span>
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
                      onClick={() => setCategory(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <label className="sort-button">
                  <SlidersHorizontal size={15} />
                  <select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option>Featured</option>
                    <option>Low to high</option>
                    <option>High to low</option>
                  </select>
                </label>
                <button
                  className={`stock-filter${inStockOnly ? ' active' : ''}`}
                  aria-pressed={inStockOnly}
                  onClick={() => setInStockOnly((current) => !current)}
                >
                  In stock
                </button>
              </>
            ) : (
              <>
                <button className="view-shop-button" onClick={() => navigate('/shop')}>
                  View all in shop <ArrowRight size={16} />
                </button>
                {admin && (
                  <button className="home-add-item" onClick={() => navigate('/admin')}>
                    <Plus size={16} /> Manage featured
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {catalogError && <p role="alert">{catalogError}</p>}
        {catalogLoading && products.length === 0 && <p>Loading products...</p>}
        {!catalogLoading && !catalogError && visible.length === 0 && (
          <div className="featured-empty">
            <p>
              {isShopPage
                ? 'No products match your filter.'
                : 'No featured items selected yet.'}
            </p>
            {!isShopPage && (
              <button className="view-shop-button" onClick={() => navigate('/shop')}>
                Browse full shop <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
        <div className="catalog-grid">
          {visible.map((p) => (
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
                onClick={() => setSelected(p)}
                style={{ background: p.tone }}
                aria-label={`View ${p.title}`}
              >
                <img src={p.image} alt={p.title} />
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
                    onClick={() => addToCart(p)}
                  >
                    {p.stock === 0 ? 'Sold out' : 'Add to kit'}
                  </button>
                  <button
                    className="product-buy-button"
                    disabled={!canAddToCart(p)}
                    onClick={() => buyNow(p)}
                  >
                    Buy with QR <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <button
        className="floating-cart"
        aria-label={`Open shopping bag (${cart.length} ${cart.length === 1 ? 'item' : 'items'})`}
        onClick={() => setCartOpen(true)}
      >
        <span className="floating-cart-label">
          <ShoppingBag size={17} strokeWidth={2} />
          <span>{cart.length > 0 ? `Bag · $${cart.reduce((s, p) => s + p.price, 0)}` : 'View bag'}</span>
        </span>
        <strong>{cart.length}</strong>
      </button>
      {selected && (
        <ItemModal
          product={selected}
          canAdd={canAddToCart(selected)}
          onClose={() => setSelected(null)}
          onAdd={addToCart}
          onBuy={buyNow}
        />
      )}
      {cartOpen && (
        <CartDrawer
          cart={cart}
          onClose={() => setCartOpen(false)}
          onRemove={(i) => setCart(cart.filter((_, n) => n !== i))}
          onClear={() => setCart([])}
          onOrderComplete={refreshProducts}
        />
      )}
    </main>
  )
}
