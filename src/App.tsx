import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUp, ShoppingBag } from 'lucide-react'
import AdminDashboard from './components/AdminDashboard'
import AdminLogin from './components/AdminLogin'
import ArrivalsRail from './components/ArrivalsRail'
import CartDrawer from './components/CartDrawer'
import CatalogSection from './components/CatalogSection'
import CustomerAccount from './components/CustomerAccount'
import DoodleCrewFooter from './components/DoodleCrewFooter'
import { ItemModal } from './components/ProductDialogs'
import StorefrontHero from './components/StorefrontHero'
import StorefrontNav from './components/StorefrontNav'
import { useCatalog } from './hooks/useCatalog'
import type { Customer, Product } from './types'
import './style.css'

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
  const [showScrollTop, setShowScrollTop] = useState(false)

  useEffect(() => {
    const updateScrollTop = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      const nearEnd =
        maxScroll > 260 && (window.scrollY / maxScroll >= 0.68 || maxScroll - window.scrollY <= 420)
      setShowScrollTop(nearEnd)
    }
    updateScrollTop()
    window.addEventListener('scroll', updateScrollTop, { passive: true })
    window.addEventListener('resize', updateScrollTop, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateScrollTop)
      window.removeEventListener('resize', updateScrollTop)
    }
  }, [route])

  const {
    products,
    loading: catalogLoading,
    syncing: catalogSyncing,
    error: catalogError,
    refreshProducts,
  } = useCatalog()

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
      {!isShopPage && (
        <ArrivalsRail products={products} loading={catalogLoading} onSelect={setSelected} />
      )}

      <CatalogSection
        isShopPage={isShopPage}
        totalCount={products.length}
        products={visible}
        categories={categories}
        category={category}
        sort={sort}
        inStockOnly={inStockOnly}
        loading={catalogLoading}
        syncing={catalogSyncing}
        error={catalogError}
        admin={admin}
        canAddToCart={canAddToCart}
        onCategoryChange={setCategory}
        onSortChange={setSort}
        onToggleInStock={() => setInStockOnly((current) => !current)}
        onSelect={setSelected}
        onAdd={addToCart}
        onBuyNow={buyNow}
        onNavigate={navigate}
      />

      <DoodleCrewFooter
        wordmark="MONOVAULT"
        brand="MONO/VAULT"
        blurb="Curated editorial garments and everyday objects. Designed with poise, stocked in small runs."
        tagline="Tailored essentials for the quiet trouble in all of us."
        columns={[
          {
            title: 'Shop',
            links: [
              {
                label: 'All objects',
                onClick: () => {
                  setCategory('All')
                  navigate('/shop')
                },
              },
              ...categories
                .filter((c) => c !== 'All')
                .map((c) => ({
                  label: c,
                  onClick: () => {
                    setCategory(c)
                    navigate('/shop')
                  },
                })),
            ],
          },
          {
            title: 'Explore',
            links: [
              { label: 'Home', onClick: () => navigate('/') },
              { label: 'Featured edit', onClick: scrollToCatalog },
              { label: 'View bag', onClick: () => setCartOpen(true) },
            ],
          },
          {
            title: 'Account',
            links: [
              {
                label: customer ? customer.displayName : 'Customer sign in',
                onClick: () => navigate('/account'),
              },
              {
                label: admin ? 'Admin studio' : 'Admin login',
                onClick: () => navigate('/admin'),
              },
            ],
          },
          {
            title: 'Studio',
            links: [
              { label: 'Milan Duomo Edit', onClick: () => navigate('/') },
              { label: 'Small-batch stock', onClick: () => navigate('/shop') },
              { label: 'QR checkout demo', onClick: () => setCartOpen(true) },
            ],
          },
        ]}
        actions={[
          {
            label: isShopPage ? 'Back to home' : 'Browse full shop',
            icon: 'sparkle',
            variant: 'outline',
            onClick: () => navigate(isShopPage ? '/' : '/shop'),
          },
          {
            label: cart.length > 0 ? `Open bag (${cart.length})` : 'Open bag',
            icon: 'star',
            variant: 'solid',
            onClick: () => setCartOpen(true),
          },
        ]}
        copyright="© 2026 MONO/VAULT. Curated with poise."
        legal={[
          { label: 'Privacy', onClick: () => navigate('/') },
          { label: 'Terms', onClick: () => navigate('/') },
        ]}
        socials={[
          { label: 'Instagram', href: 'https://instagram.com' },
          { label: 'Pinterest', href: 'https://pinterest.com' },
        ]}
      />

      <button
        type="button"
        className={`scroll-top-btn${showScrollTop ? ' is-visible' : ''}`}
        aria-label="Scroll to top"
        title="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        <ArrowUp size={18} strokeWidth={2.2} />
      </button>

      <button
        className="floating-cart"
        aria-label={`Open shopping bag (${cart.length} ${cart.length === 1 ? 'item' : 'items'})`}
        onClick={() => setCartOpen(true)}
      >
        <span className="floating-cart-label">
          <ShoppingBag size={17} strokeWidth={2} />
          <span>
            {cart.length > 0 ? `Bag · $${cart.reduce((s, p) => s + p.price, 0)}` : 'View bag'}
          </span>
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
