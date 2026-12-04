import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Users,
  UserRound,
  X,
  Zap,
} from 'lucide-react'
import AdminLogin from './components/AdminLogin'
import CartDrawer from './components/CartDrawer'
import CustomerAccount from './components/CustomerAccount'
import { ImageCropper, ItemModal } from './components/ProductDialogs'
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
  }, [category, inStockOnly, products, query, sort])
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((product) => product.category))).sort()],
    [products],
  )
  const featuredProduct = useMemo(
    () => products.find((product) => product.featured) ?? products[0],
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
          <p>Checking your account…</p>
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
          <p>Checking admin access…</p>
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
          navigate('/')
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
        <StorefrontHero featuredProduct={featuredProduct} onScrollToCatalog={scrollToCatalog} />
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
            <span>{isShopPage ? `SHOP / ${products.length} OBJECTS` : 'ALL OBJECTS'}</span>
            <h2 className="editorial-heading">
              {isShopPage ? 'SHOP THE COLLECTION' : 'MARKETPLACE'}
              <span className="script-accent">
                {isShopPage ? 'Find your next essential' : 'Objects with intent'}
              </span>
            </h2>
          </div>
          <div className="catalog-tools">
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
            {admin && !isShopPage && (
              <button className="home-add-item" onClick={() => navigate('/admin?section=add-item')}>
                <Plus size={16} /> Add item
              </button>
            )}
          </div>
        </div>
        {catalogError && <p role="alert">{catalogError}</p>}
        {catalogLoading && products.length === 0 && <p>Loading products...</p>}
        {!catalogLoading && !catalogError && products.length === 0 && (
          <p>No products are available.</p>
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
      <button className="floating-cart" onClick={() => setCartOpen(true)}>
        <span>
          <ShoppingBag size={16} /> YOUR KIT
        </span>
        <strong>{String(cart.length).padStart(2, '0')}</strong>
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

function AdminDashboard({
  initialSection,
  onStorefront,
  onLogout,
}: {
  initialSection: 'Overview' | 'Add Item'
  onStorefront: () => void
  onLogout: () => Promise<void>
}) {
  const [active, setActive] = useState<'Overview' | 'Inventory' | 'Orders' | 'Add Item'>(
    initialSection,
  )
  const [inventory, setInventory] = useState<Product[]>([])
  const [inventoryError, setInventoryError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [cropFile, setCropFile] = useState('')
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('148')
  const [stock, setStock] = useState('100')
  const [category, setCategory] = useState('Outerwear')
  const [featured, setFeatured] = useState(false)
  const [featureUpdatingId, setFeatureUpdatingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nav = ['Overview', 'Inventory', 'Orders'] as const
  const signOut = async () => {
    setLogoutError('')
    try {
      await onLogout()
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }
  useEffect(() => {
    let active = true
    const loadInventory = async () => {
      try {
        const response = await fetch('/api/admin/items', { credentials: 'include' })
        if (!response.ok) throw new Error('Inventory could not be loaded.')
        const items: ApiItem[] = await response.json()
        if (active) setInventory(items.map(toProduct))
      } catch (error) {
        if (active) {
          setInventoryError(
            error instanceof Error ? error.message : 'Inventory could not be loaded.',
          )
        }
      }
    }
    void loadInventory()
    return () => {
      active = false
    }
  }, [])
  const chooseFile = (file: File) => {
    if (
      file.size > 5 * 1024 * 1024 ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ) {
      alert('Use a PNG, JPG or WebP under 5MB.')
      return
    }
    setCropFile(URL.createObjectURL(file))
  }
  const saveItem = async () => {
    setSaving(true)
    try {
      const response = await fetch('/api/admin/items', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          priceCents: Number(price) * 100,
          stockQty: Number(stock),
          category,
          imageUrl:
            preview ||
            'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=85',
          badge: null,
          featured,
          published: true,
        }),
      })
      if (!response.ok) throw new Error('Item could not be saved.')
      const created: ApiItem = await response.json()
      const createdProduct = toProduct(created)
      setInventory((current) => [
        createdProduct,
        ...current.map((item) => ({
          ...item,
          featured: createdProduct.featured ? false : item.featured,
        })),
      ])
      setFeatured(false)
      setActive('Inventory')
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to save item')
    } finally {
      setSaving(false)
    }
  }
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
  return (
    <main className="admin">
      <header className="admin-header">
        <button className="brand admin-brand" onClick={onStorefront}>
          <span className="brand-mark">M</span>
          <span>MONO/VAULT</span>
        </button>
        <button className="admin-shop-link" onClick={onStorefront}>
          Visit shop <ArrowRight size={15} />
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
      </header>
      {logoutError && (
        <p className="admin-error" role="alert">
          {logoutError}
        </p>
      )}
      {inventoryError && <p role="alert">{inventoryError}</p>}
      {active === 'Add Item' ? (
        <section className="dashboard editor-view">
          <div className="dashboard-top">
            <div>
              <span>INVENTORY / NEW</span>
              <h1>ADD ITEM</h1>
              <span className="script-accent">Make room for a new find</span>
            </div>
            <button className="date-button" onClick={() => setActive('Inventory')}>
              Cancel
            </button>
          </div>
          <div className="item-editor">
            <div className="image-editor">
              <span>PRODUCT IMAGE</span>
              {preview ? (
                <img src={preview} alt="Cropped product" />
              ) : (
                <label className="drop-zone">
                  <Plus size={24} />
                  <strong>Drop or choose image</strong>
                  <span>PNG, JPG or WebP — max 5MB</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => e.target.files?.[0] && chooseFile(e.target.files[0])}
                  />
                </label>
              )}
            </div>
            <div className="item-fields">
              <label>
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Arc Field Jacket"
                />
              </label>
              <label>
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Outerwear</option>
                  <option>Tops</option>
                  <option>Footwear</option>
                  <option>Accessories</option>
                </select>
              </label>
              <div className="field-row">
                <label>
                  Price
                  <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
                <label>
                  Stock
                  <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
                </label>
              </div>
              <label>
                Description
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief product description"
                />
              </label>
              <label className="featured-option">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                <span>
                  Feature on homepage
                  <small>Replaces the current featured product.</small>
                </span>
              </label>
              <button className="save-item" disabled={saving} onClick={saveItem}>
                {saving ? 'Saving...' : 'Publish item'}
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
          {cropFile && (
            <ImageCropper
              file={cropFile}
              onClose={() => setCropFile('')}
              onConfirm={(blob) => {
                setPreview(URL.createObjectURL(blob))
                setCropFile('')
              }}
            />
          )}
        </section>
      ) : active === 'Inventory' ? (
        <section className="dashboard">
          <div className="dashboard-top">
            <div>
              <span>CONTROL / STOCK</span>
              <h1>INVENTORY</h1>
              <span className="script-accent">Everything in its place</span>
            </div>
          </div>
          <div className="inventory-page">
            <div className="inventory-head">
              <div>
                <span>ALL PRODUCTS</span>
                <strong>{inventory.length} items</strong>
              </div>
            </div>
            <div className="inventory-table">
              {inventory.map((p) => (
                <div className="inventory-row" key={p.id}>
                  <img src={p.image} alt="" />
                  <strong>{p.title}</strong>
                  <span>{p.category}</span>
                  <b>${p.price}</b>
                  <span className="stock-pill">{p.stock} in stock</span>
                  <button
                    className={`feature-toggle${p.featured ? ' active' : ''}`}
                    aria-label={`${p.featured ? 'Remove featured status from' : 'Feature'} ${p.title}`}
                    aria-pressed={p.featured}
                    title={p.featured ? 'Remove from homepage feature' : 'Feature on homepage'}
                    disabled={featureUpdatingId !== null}
                    onClick={() => void toggleFeatured(p)}
                  >
                    <Star size={15} fill={p.featured ? 'currentColor' : 'none'} />
                    <span>{p.featured ? 'Featured' : 'Set feature'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : active === 'Orders' ? (
        <section className="dashboard">
          <div className="dashboard-top">
            <div>
              <span>SALES / LOG</span>
              <h1>ORDERS</h1>
              <span className="script-accent">Store activity</span>
            </div>
          </div>
          <div className="orders-empty">
            <Package size={30} />
            <h2>No active orders</h2>
            <p>New storefront orders will appear here.</p>
          </div>
        </section>
      ) : (
        <section className="dashboard">
          <div className="dashboard-top">
            <div>
              <span>PERFORMANCE / 7 DAYS</span>
              <h1>OVERVIEW</h1>
              <span className="script-accent">At a glance</span>
            </div>
            <button className="date-button">
              May 12 — May 18 <ChevronDown size={14} />
            </button>
          </div>
          <div className="bento-grid">
            <article className="metric-card dark-card">
              <span>ACTIVE SALES</span>
              <strong>24</strong>
              <div className="trend">
                <b>+12.8%</b>
                <span>from last week</span>
              </div>
              <svg viewBox="0 0 320 80" preserveAspectRatio="none">
                <path d="M0 68 C40 68,45 38,80 48 S130 58,155 28 S205 42,228 20 S275 31,320 8" />
              </svg>
            </article>
            <article className="metric-card">
              <span>NET REVENUE</span>
              <strong>$18,420</strong>
              <div className="mini-bars">
                {[45, 64, 38, 72, 58, 88, 67, 92, 74, 82].map((h, i) => (
                  <i key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
            </article>
            <article className="metric-card">
              <span>UNITS SOLD</span>
              <strong>186</strong>
              <div className="unit-progress">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <i key={n} />
                ))}
              </div>
              <p>82% of monthly target</p>
            </article>
            <article className="metric-card gauge-card">
              <span>STORE SCORE</span>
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
                  <strong>Live stock</strong>
                </div>
              </div>
              <div className="inventory-table">
                {inventory.slice(0, 4).map((p) => (
                  <div className="inventory-row" key={p.id}>
                    <img src={p.image} alt="" />
                    <strong>{p.title}</strong>
                    <span>{p.category}</span>
                    <b>${p.price}</b>
                    <span className="stock-pill">{p.stock} in stock</span>
                    <button
                      className={`feature-toggle${p.featured ? ' active' : ''}`}
                      aria-label={`${p.featured ? 'Remove featured status from' : 'Feature'} ${p.title}`}
                      aria-pressed={p.featured}
                      title={p.featured ? 'Remove from homepage feature' : 'Feature on homepage'}
                      disabled={featureUpdatingId !== null}
                      onClick={() => void toggleFeatured(p)}
                    >
                      <Star size={15} fill={p.featured ? 'currentColor' : 'none'} />
                      <span>{p.featured ? 'Featured' : 'Set feature'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </article>
            <article className="activity-card">
              <span>ACTIVITY</span>
              <div className="activity-item">
                <div className="activity-icon">
                  <Package size={16} />
                </div>
                <p>
                  <strong>14 orders</strong>
                  <span>processed today</span>
                </p>
              </div>
              <div className="activity-item">
                <div className="activity-icon terracotta">
                  <Users size={16} />
                </div>
                <p>
                  <strong>38 visitors</strong>
                  <span>converted this week</span>
                </p>
              </div>
            </article>
          </div>
        </section>
      )}
      <nav className="admin-dock">
        {nav.map((name, i) => {
          const Icon = i === 0 ? LayoutDashboard : i === 1 ? Package : Zap
          return (
            <button
              key={name}
              className={active === name ? 'active' : ''}
              onClick={() => setActive(name)}
            >
              <Icon size={17} />
              <span>{name}</span>
            </button>
          )
        })}
      </nav>
    </main>
  )
}
