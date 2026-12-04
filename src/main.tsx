import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Users,
  X,
  Zap,
} from 'lucide-react'
import Cropper from 'react-easy-crop'
import './style.css'

type Product = {
  id: string
  title: string
  category: string
  price: number
  stock: number
  badge?: string
  image: string
  tone: string
}

type ApiItem = {
  id: string
  title: string
  category: string | null
  priceCents: number
  stockQty: number
  imageUrl: string
  badge: string | null
}

const toProduct = (item: ApiItem): Product => ({
  id: item.id,
  title: item.title,
  category: item.category || 'Uncategorized',
  price: item.priceCents / 100,
  stock: item.stockQty,
  badge: item.badge || undefined,
  image: item.imageUrl,
  tone: '#77716b',
})

function App() {
  const [admin, setAdmin] = useState(false),
    [loginOpen, setLoginOpen] = useState(false),
    [cartOpen, setCartOpen] = useState(false),
    [selected, setSelected] = useState<Product | null>(null)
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
        setLoginOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const visible = useMemo(() => {
    let list = products.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        `${p.title} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
    )
    if (sort === 'Low to high') list = [...list].sort((a, b) => a.price - b.price)
    if (sort === 'High to low') list = [...list].sort((a, b) => b.price - a.price)
    return list
  }, [category, products, query, sort])
  const cartQuantity = (product: Product) => cart.filter((item) => item.id === product.id).length
  const canAddToCart = (product: Product) => cartQuantity(product) < product.stock
  const addToCart = (product: Product) =>
    setCart((current) =>
      current.filter((item) => item.id === product.id).length < product.stock
        ? [...current, product]
        : current,
    )
  if (admin)
    return (
      <AdminDashboard
        onExit={async () => {
          await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(
            () => {},
          )
          setAdmin(false)
        }}
      />
    )
  if (loginOpen)
    return (
      <AdminLogin
        onCancel={() => setLoginOpen(false)}
        onSuccess={() => {
          setLoginOpen(false)
          setAdmin(true)
        }}
      />
    )
  return (
    <main className="storefront">
      <nav className="pill-nav">
        <button className="brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="brand-mark">M</span>
          <span>MONO/VAULT</span>
        </button>
        <button
          className="nav-category"
          onClick={() => document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Shop <ChevronDown size={14} />
        </button>
        <label className="nav-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items"
            aria-label="Search items"
          />
        </label>
        <button className="admin-trigger" onClick={() => setLoginOpen(true)}>
          Admin
        </button>
        <button className="cart-trigger" onClick={() => setCartOpen(true)}>
          <ShoppingBag size={17} />
          <span>{cart.length}</span>
        </button>
      </nav>
      <section className="hero-section">
        <div className="grain" />
        <div className="orb orb-one" />
        <div className="orb orb-two" />
        <div className="city-silhouette" aria-hidden="true" />
        <div className="hero-copy">
          <div className="hero-kicker">
            <span>01</span> / CURATED DROP
          </div>
          <h1>
            RANGE
            <br />
            <em>STATE</em>
          </h1>
          <p>
            Objects for the in-between.
            <br />
            Selected for motion and utility.
          </p>
          <button
            className="hero-button"
            onClick={() =>
              document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            Explore drop <ArrowRight size={18} />
          </button>
        </div>
        <div className="hero-model">
          <span className="vertical-note">COLLECTION / 001</span>
          <img
            src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1100&q=90"
            alt="Model wearing the featured collection"
          />
          <div className="hero-spec">
            <span>FEATURED / 01</span>
            <strong>{products[0]?.title.toUpperCase() ?? 'CURATED SELECTION'}</strong>
            {products[0] && <b>${products[0].price}</b>}
          </div>
        </div>
      </section>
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
                document.querySelector('.product-rail')?.scrollBy({ left: 320, behavior: 'smooth' })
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
      <section className="catalog" id="catalog">
        <div className="catalog-heading">
          <div>
            <span>ALL OBJECTS</span>
            <h2 className="editorial-heading">
              MARKETPLACE <span className="script-accent">Objects with intent</span>
            </h2>
          </div>
          <div className="catalog-tools">
            <div className="category-tabs">
              {['All', 'Outerwear', 'Tops', 'Footwear', 'Accessories'].map((n) => (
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
              <button
                className="catalog-image"
                onClick={() => setSelected(p)}
                style={{ background: p.tone }}
              >
                {p.badge && <span className="badge">{p.badge}</span>}
                <img src={p.image} alt={p.title} />
              </button>
              <div className="catalog-meta">
                <div>
                  <strong>{p.title}</strong>
                  <span>
                    {p.category} · {p.stock} in stock
                  </span>
                </div>
                <div className="price-column">
                  <strong>${p.price}</strong>
                  <button disabled={!canAddToCart(p)} onClick={() => addToCart(p)}>
                    {p.stock === 0 ? 'Sold out' : '+ Add'}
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

function AdminLogin({ onCancel, onSuccess }: { onCancel: () => void; onSuccess: () => void }) {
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
        </form>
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
}: {
  product: Product
  canAdd: boolean
  onClose: () => void
  onAdd: (p: Product) => void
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
          <p>
            Precision-built essentials with a restrained profile and considered everyday utility.
          </p>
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
            <button disabled={!canAdd} onClick={() => onAdd(product)}>
              {product.stock === 0 ? 'Sold out' : 'Add to kit'} <Plus size={16} />
            </button>
          </div>
        </div>
      </div>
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
      setConfirmation(`Order ${String(order.id).slice(0, 8).toUpperCase()} confirmed`)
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
          <label className="checkout-email">
            Email for order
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
          {checkingOut ? 'Processing...' : 'Complete order'}
          <ArrowRight size={18} />
        </button>
        {confirmation && cart.length > 0 && <p className="checkout-status">{confirmation}</p>}
      </aside>
    </div>
  )
}

function AdminDashboard({ onExit }: { onExit: () => void }) {
  const [active, setActive] = useState('Overview')
  const [inventory, setInventory] = useState<Product[]>([])
  const [inventoryError, setInventoryError] = useState('')
  const [cropFile, setCropFile] = useState('')
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('148')
  const [stock, setStock] = useState('100')
  const [category, setCategory] = useState('Outerwear')
  const [saving, setSaving] = useState(false)
  const nav = ['Overview', 'Inventory', 'Orders', 'Add Item']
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
          description: '',
          priceCents: Number(price) * 100,
          stockQty: Number(stock),
          category,
          imageUrl:
            preview ||
            'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=85',
          badge: null,
          featured: false,
          published: true,
        }),
      })
      if (!response.ok) throw new Error('Item could not be saved.')
      const created: ApiItem = await response.json()
      setInventory((current) => [toProduct(created), ...current])
      setActive('Inventory')
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to save item')
    } finally {
      setSaving(false)
    }
  }
  return (
    <main className="admin">
      <header className="admin-header">
        <button className="brand admin-brand" onClick={onExit}>
          <span className="brand-mark">M</span>
          <span>MONO/VAULT</span>
        </button>
        <div className="admin-title">
          <span>CONTROL ROOM</span>
          <strong>Good morning, Alex</strong>
        </div>
        <button
          className="header-add-item"
          aria-label="Add item"
          onClick={() => setActive('Add Item')}
        >
          <Plus size={16} />
          <span>Add item</span>
        </button>
        <button className="profile">
          <span>AJ</span>
          <ChevronDown size={14} />
        </button>
      </header>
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
                <textarea placeholder="Brief product description" />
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
            <button className="date-button" onClick={() => setActive('Add Item')}>
              <Plus size={14} /> New item
            </button>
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
                  <button>•••</button>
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
                <button onClick={() => setActive('Add Item')}>
                  <Plus size={15} /> New item
                </button>
              </div>
              <div className="inventory-table">
                {inventory.slice(0, 4).map((p) => (
                  <div className="inventory-row" key={p.id}>
                    <img src={p.image} alt="" />
                    <strong>{p.title}</strong>
                    <span>{p.category}</span>
                    <b>${p.price}</b>
                    <span className="stock-pill">{p.stock} in stock</span>
                    <button>•••</button>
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
          const Icon = i === 0 ? LayoutDashboard : i === 1 ? Package : i === 2 ? Zap : Plus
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
