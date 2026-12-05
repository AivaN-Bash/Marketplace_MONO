import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import AdminDashboard from './components/admin/AdminDashboard'
import AdminLogin from './components/auth/AdminLogin'
import CustomerAccount from './components/auth/CustomerAccount'
import ArrivalsRail from './components/storefront/ArrivalsRail'
import CartDrawer from './components/storefront/CartDrawer'
import CatalogSection from './components/storefront/CatalogSection'
import ItemModal from './components/storefront/ItemModal'
import StorefrontHero from './components/storefront/StorefrontHero'
import StorefrontNav from './components/storefront/StorefrontNav'
import { toProduct } from './lib/products'
import type { ApiItem, Customer, Product } from './types'
import './styles/tokens.css'
import './styles/storefront.css'
import './styles/auth.css'
import './styles/admin.css'

export default function App() {
  const [route, setRoute] = useState(() => `${window.location.pathname}${window.location.search}`)
  const [admin, setAdmin] = useState(false)
  const [adminReady, setAdminReady] = useState(false)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [customerReady, setCustomerReady] = useState(false)

  const [cartOpen, setCartOpen] = useState(false)
  const [desktopShopOpen, setDesktopShopOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [selected, setSelected] = useState<Product | null>(null)
  const [inStockOnly, setInStockOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('Featured')

  const [products, setProducts] = useState<Product[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [cart, setCart] = useState<Product[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('monovault-cart') || '[]')
    } catch {
      return []
    }
  })

  const [routePath, routeQuery = ''] = route.split('?')
  const isShopPage = routePath === '/shop'

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path)
    setRoute(`${window.location.pathname}${window.location.search}`)
    setDesktopShopOpen(false)
    setMobileNavOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  useEffect(() => {
    const onPopState = () => setRoute(`${window.location.pathname}${window.location.search}`)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    let active = true
    fetch('/api/auth/customer/me', { credentials: 'include' })
      .then(async (response) => (response.ok ? ((await response.json()) as Customer) : null))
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

  const visibleProducts = useMemo(() => {
    let list = products.filter(
      (product) =>
        (category === 'All' || product.category === category) &&
        (!inStockOnly || product.stock > 0) &&
        `${product.title} ${product.category}`.toLowerCase().includes(query.toLowerCase()),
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
          navigate('/admin')
        }}
      />
    )
  }

  return (
    <main className={`storefront${isShopPage ? ' shop-page' : ''}`}>
      <StorefrontNav
        isShopPage={isShopPage}
        query={query}
        onQueryChange={setQuery}
        admin={admin}
        customer={customer}
        cartCount={cart.length}
        desktopShopOpen={desktopShopOpen}
        mobileNavOpen={mobileNavOpen}
        onToggleDesktopShop={() => setDesktopShopOpen((open) => !open)}
        onCloseDesktopShop={() => setDesktopShopOpen(false)}
        onToggleMobileNav={() => setMobileNavOpen((open) => !open)}
        onOpenCart={() => setCartOpen(true)}
        onNavigate={navigate}
      />

      {!isShopPage && <StorefrontHero onScrollToCatalog={scrollToCatalog} />}
      {!isShopPage && <ArrivalsRail products={products} onSelect={setSelected} />}

      <CatalogSection
        isShopPage={isShopPage}
        totalCount={products.length}
        products={visibleProducts}
        categories={categories}
        category={category}
        sort={sort}
        inStockOnly={inStockOnly}
        loading={catalogLoading}
        error={catalogError}
        admin={admin}
        canAddToCart={canAddToCart}
        onCategoryChange={setCategory}
        onSortChange={setSort}
        onToggleInStock={() => setInStockOnly((current) => !current)}
        onSelect={setSelected}
        onAdd={addToCart}
        onBuyNow={buyNow}
        onAddItem={() => navigate('/admin?section=add-item')}
      />

      <button className="floating-cart" onClick={() => setCartOpen(true)}>
        <span>
          <ShoppingBag size={15} /> YOUR KIT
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
          onRemove={(index) => setCart(cart.filter((_, i) => i !== index))}
          onClear={() => setCart([])}
          onOrderComplete={refreshProducts}
        />
      )}
    </main>
  )
}
