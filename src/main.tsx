import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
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
import Cropper from 'react-easy-crop'
import './style.css'

type Product = {
  id: string
  title: string
  description: string
  category: string
  price: number
  stock: number
  badge?: string
  featured: boolean
  image: string
  tone: string
}

type ApiItem = {
  id: string
  title: string
  description: string | null
  category: string | null
  priceCents: number
  stockQty: number
  imageUrl: string
  badge: string | null
  featured: boolean
  published: boolean
}

type Customer = {
  id: string
  email: string
  displayName: string
}

const toProduct = (item: ApiItem): Product => ({
  id: item.id,
  title: item.title,
  description: item.description?.trim() || 'A considered essential designed for everyday use.',
  category: item.category || 'Uncategorized',
  price: item.priceCents / 100,
  stock: item.stockQty,
  badge: item.badge || undefined,
  featured: item.featured,
  image: item.imageUrl,
  tone: '#77716b',
})

function App() {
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
        <section className="hero-section">
          <div className="grain" />
          <div className="hero-grid" aria-hidden="true" />
          <div className="hero-topline">
            <span>MONO/VAULT // DROP 01</span>
            <span>TECHNICAL GOODS / VOLUME 07</span>
          </div>
          <div className="hero-copy">
            <div className="hero-kicker">
              <span>ISSUE 01</span> — TECHNICAL OUTERWEAR & EVERYDAY HARDWARE
            </div>
            <h1>
              <span>RANGE</span> <em>STATE</em>
            </h1>
            <p>Gear for the commute, the weather, and the long way home.</p>
            <button className="hero-button" onClick={scrollToCatalog}>
              ENTER DROP <ArrowRight size={18} />
            </button>
          </div>
          <div className="hero-model">
            <span className="vertical-note">FIELD NOTES / 2026</span>
            <img
              src={
                featuredProduct?.image ??
                'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1100&q=90'
              }
              alt={
                featuredProduct ? `Featured ${featuredProduct.title}` : 'Editorial fashion portrait'
              }
            />
          </div>
          <div className="hero-footer">
            <div className="hero-feature-copy">
              <span>FEATURED // {featuredProduct?.category.toUpperCase() ?? 'DROP 01'}</span>
              <strong>{featuredProduct?.title.toUpperCase() ?? 'CURATED SELECTION'}</strong>
              {featuredProduct && <b>${featuredProduct.price}</b>}
            </div>
            <p>
              {featuredProduct?.description ??
                'Technical outerwear and considered hardware, selected for everyday use.'}
            </p>
            <div className="hero-issue">
              <span>01 / {String(Math.max(products.length, 1)).padStart(2, '0')}</span>
              <b aria-label="Enter the collection">»»»»»</b>
            </div>
          </div>
        </section>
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

function AdminLogin({
  onCancel,
  onCustomer,
  onSuccess,
}: {
  onCancel: () => void
  onCustomer: () => void
  onSuccess: () => void
}) {
  const [identifier, setIdentifier] = useState(import.meta.env.DEV ? 'admin' : '')
  const [password, setPassword] = useState(import.meta.env.DEV ? 'admin123' : '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: identifier, password }),
        credentials: 'include',
      })
      if (response.status === 401) throw new Error('Username or password is incorrect.')
      if (response.status === 403) {
        throw new Error(
          'Admin sign-in was blocked (403). Check the admin access settings or try again shortly.',
        )
      }
      if (!response.ok) {
        throw new Error(
          `The sign-in service returned an error (${response.status}). Try again later.`,
        )
      }
      const session = await fetch('/api/auth/me', { credentials: 'include' })
      if (!session.ok) {
        throw new Error(
          'Your credentials were accepted, but the admin session could not be verified.',
        )
      }
      onSuccess()
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Unable to reach the sign-in service. Check your connection and try again.'
          : err instanceof Error
            ? err.message
            : 'Unable to sign in.',
      )
    } finally {
      setLoading(false)
    }
  }
  return (
    <main className="login-screen">
      <button className="login-back" onClick={onCancel}>
        ← Storefront
      </button>
      <section className="login-panel">
        <div className="login-brand">
          <span>M</span>
          <b>MONO/VAULT</b>
        </div>
        <div className="login-heading">
          <span>ADMIN ACCESS</span>
          <h1>
            CONTROL
            <br />
            ROOM
          </h1>
          <span className="script-accent">Welcome back</span>
        </div>
        <form onSubmit={submit}>
          <label>
            Admin username or email
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              placeholder="admin"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="login-error">{error}</p>}
          <button className="login-submit" disabled={loading}>
            {loading ? 'Authenticating...' : 'Enter dashboard'}
            <ArrowRight size={17} />
          </button>
          <button type="button" className="login-alternate" onClick={onCustomer}>
            Need a customer account? Sign in or create one
          </button>
        </form>
      </section>
    </main>
  )
}

function CustomerAccount({
  customer,
  onCancel,
  onAdmin,
  onSuccess,
  onLogout,
}: {
  customer: Customer | null
  onCancel: () => void
  onAdmin: () => void
  onSuccess: (customer: Customer) => void
  onLogout: () => Promise<void>
}) {
  const [registering, setRegistering] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(
        registering ? '/api/auth/customer/register' : '/api/auth/customer/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(
            registering ? { displayName, email, password } : { email, password },
          ),
        },
      )
      if (response.status === 401) throw new Error('Email or password is incorrect.')
      if (response.status === 409) throw new Error('An account with this email already exists.')
      if (response.status === 403) {
        throw new Error('Customer sign-in was blocked (403). Please try again shortly.')
      }
      if (!response.ok) {
        throw new Error(`Account service returned an error (${response.status}). Try again later.`)
      }
      onSuccess((await response.json()) as Customer)
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? 'Unable to reach the account service. Check your connection and try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'Unable to sign in.',
      )
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    setLogoutError('')
    try {
      await onLogout()
    } catch (requestError) {
      setLogoutError(requestError instanceof Error ? requestError.message : 'Could not sign out.')
    }
  }

  return (
    <main className="login-screen">
      <button className="login-back" onClick={onCancel}>
        ← Storefront
      </button>
      <section className="login-panel customer-login-panel">
        <div className="login-brand">
          <span>M</span>
          <b>MONO/VAULT</b>
        </div>
        {customer ? (
          <div className="account-welcome">
            <div className="login-heading">
              <span>YOUR ACCOUNT</span>
              <h1>WELCOME</h1>
              <span className="script-accent">{customer.displayName}</span>
            </div>
            <p>{customer.email}</p>
            <p>Use your account to sign in and shop. Your basket stays on this device.</p>
            {logoutError && <p className="login-error">{logoutError}</p>}
            <button className="login-submit" onClick={onCancel}>
              Continue shopping <ArrowRight size={17} />
            </button>
            <button className="login-alternate" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <>
            <div className="login-heading">
              <span>CUSTOMER ACCOUNT</span>
              <h1>{registering ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</h1>
              <span className="script-accent">
                {registering ? 'Join the collection' : 'Sign in to your account'}
              </span>
            </div>
            <form onSubmit={submit}>
              {registering && (
                <label>
                  Name
                  <input
                    type="text"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </label>
              )}
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  minLength={registering ? 8 : undefined}
                  required
                />
              </label>
              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}
              <button className="login-submit" disabled={loading}>
                {loading ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="login-alternate"
                onClick={() => {
                  setRegistering((current) => !current)
                  setError('')
                }}
              >
                {registering ? 'Already have an account? Sign in' : 'New here? Create an account'}
              </button>
              <button type="button" className="login-alternate" onClick={onAdmin}>
                Store administrator? Sign in here
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  )
}

type CropArea = { x: number; y: number; width: number; height: number }

function ImageCropper({
  file,
  onClose,
  onConfirm,
}: {
  file: string
  onClose: () => void
  onConfirm: (blob: Blob) => void
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [aspect, setAspect] = useState(4 / 5)
  const [area, setArea] = useState<CropArea | null>(null)
  const confirm = async () => {
    if (!area) return
    const image = new Image()
    image.src = file
    await new Promise<void>((resolve) => {
      image.onload = () => resolve()
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = Math.round(1200 / aspect)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (blob) onConfirm(blob)
      },
      'image/webp',
      0.82,
    )
  }
  return (
    <div className="crop-backdrop">
      <section className="crop-modal">
        <div className="crop-head">
          <div>
            <span>IMAGE EDITOR</span>
            <h2>Crop product photo</h2>
          </div>
          <button onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="crop-stage">
          <Cropper
            image={file}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
            showGrid={false}
          />
        </div>
        <div className="crop-controls">
          <label>
            Zoom
            <input
              type="range"
              min="1"
              max="3"
              step=".05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <div className="aspect-options">
            <button className={aspect === 4 / 5 ? 'active' : ''} onClick={() => setAspect(4 / 5)}>
              4 : 5
            </button>
            <button className={aspect === 1 ? 'active' : ''} onClick={() => setAspect(1)}>
              1 : 1
            </button>
          </div>
          <button className="crop-confirm" onClick={confirm}>
            Confirm crop
          </button>
        </div>
      </section>
    </div>
  )
}

function ItemModal({
  product,
  canAdd,
  onClose,
  onAdd,
  onBuy,
}: {
  product: Product
  canAdd: boolean
  onClose: () => void
  onAdd: (p: Product) => void
  onBuy: (p: Product) => void
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="item-modal" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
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
                {product.stock === 0 ? 'Sold out' : 'Add to kit'} <Plus size={16} />
              </button>
              <button disabled={!canAdd} onClick={() => onBuy(product)}>
                Buy with QR <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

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

function CartDrawer({
  cart,
  onClose,
  onRemove,
  onClear,
  onOrderComplete,
}: {
  cart: Product[]
  onClose: () => void
  onRemove: (i: number) => void
  onClear: () => void
  onOrderComplete: () => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [checkingOut, setCheckingOut] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const total = cart.reduce((s, p) => s + p.price, 0)
  const checkout = async () => {
    if (!email || cart.length === 0) return
    setCheckingOut(true)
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
          customerEmail: email,
          items: Array.from(quantities, ([itemId, quantity]) => ({ itemId, quantity })),
        }),
      })
      if (response.status === 409) {
        await onOrderComplete()
        throw new Error('Some items no longer have enough stock. Review your cart and try again.')
      }
      if (!response.ok) throw new Error('Checkout could not be completed')
      const order: { id: string } = await response.json()
      setConfirmation(
        `Demo order ${String(order.id).slice(0, 8).toUpperCase()} confirmed. No payment was taken.`,
      )
      onClear()
      await onOrderComplete()
    } catch (error) {
      setConfirmation(error instanceof Error ? error.message : 'Checkout failed')
    } finally {
      setCheckingOut(false)
    }
  }
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside className="cart-drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span>YOUR SELECTION</span>
            <h2>Cart / {String(cart.length).padStart(2, '0')}</h2>
          </div>
          <button onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="drawer-items">
          {cart.length === 0 ? (
            <div className="empty-cart">
              <ShoppingBag size={30} />
              <p>{confirmation || 'Your kit is empty.'}</p>
            </div>
          ) : (
            cart.map((p, i) => (
              <div className="drawer-item" key={`${p.id}-${i}`}>
                <img src={p.image} alt="" />
                <div>
                  <strong>{p.title}</strong>
                  <span>Qty 1</span>
                </div>
                <b>${p.price}</b>
                <button onClick={() => onRemove(i)}>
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
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
        )}
        <button
          className="checkout"
          disabled={cart.length === 0 || checkingOut || !email}
          onClick={checkout}
        >
          {checkingOut ? 'Processing...' : 'Confirm demo order'}
          <ArrowRight size={18} />
        </button>
        {confirmation && cart.length > 0 && <p className="checkout-status">{confirmation}</p>}
      </aside>
    </div>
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

createRoot(document.getElementById('app')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
