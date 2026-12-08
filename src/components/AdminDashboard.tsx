import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Minus,
  Package,
  Pipette,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { toProduct } from '../lib/products'
import type { ApiItem, Product, ProductColor } from '../types'
import BrandMark from './BrandMark'
import FlowActionButton from './FlowActionButton'
import { ImageCropper } from './ProductDialogs'
import './AdminDashboard.css'

type AdminTab = 'Products' | 'Overview' | 'Orders'
type ProductFilter = 'All' | 'Featured' | 'Out of stock'

type Metrics = {
  activeSales: number
  revenueCents: number
  unitsSold: number
  score: number
}

type AdminOrder = {
  id: string
  customerEmail: string
  totalCents: number
  status: string
  createdAt: string
  items: { title: string; quantity: number }[]
}

type AdminDashboardProps = {
  initialSection: 'Overview' | 'Add Item'
  onStorefront: () => void
  onLogout: () => Promise<void>
}

export default function AdminDashboard({
  initialSection,
  onStorefront,
  onLogout,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>(initialSection === 'Overview' ? 'Products' : 'Products')
  const [adding, setAdding] = useState(initialSection === 'Add Item')
  const [inventory, setInventory] = useState<Product[]>([])
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ProductFilter>('All')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // New item form state
  const [cropFile, setCropFile] = useState('')
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('148')
  const [stock, setStock] = useState('25')
  const [category, setCategory] = useState('Outerwear')
  const [featured, setFeatured] = useState(true)
  const [saving, setSaving] = useState(false)

  // Color palette state (24 base colors + custom picker + photo extraction)
  const [baseColors, setBaseColors] = useState<ProductColor[]>([])
  const [selectedColors, setSelectedColors] = useState<ProductColor[]>([
    { name: 'Obsidian', hex: '#1E2229' },
  ])
  const [customHex, setCustomHex] = useState('#4B5B73')
  const [customName, setCustomName] = useState('')
  const [extractedColors, setExtractedColors] = useState<ProductColor[]>([])
  const [extractingColors, setExtractingColors] = useState(false)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2600)
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const [itemsRes, metricsRes, ordersRes, colorsRes] = await Promise.all([
          fetch('/api/admin/items', { credentials: 'include' }),
          fetch('/api/admin/metrics', { credentials: 'include' }),
          fetch('/api/admin/orders', { credentials: 'include' }),
          fetch('/api/admin/colors/base', { credentials: 'include' }),
        ])
        if (!itemsRes.ok) throw new Error('Inventory could not be loaded.')
        const items: ApiItem[] = await itemsRes.json()
        if (active) setInventory(items.map(toProduct))
        if (metricsRes.ok && active) {
          setMetrics((await metricsRes.json()) as Metrics)
        }
        if (ordersRes.ok && active) {
          setOrders((await ordersRes.json()) as AdminOrder[])
        }
        if (colorsRes.ok && active) {
          setBaseColors((await colorsRes.json()) as ProductColor[])
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load admin data.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const featuredCount = useMemo(() => inventory.filter((p) => p.featured).length, [inventory])
  const outOfStockCount = useMemo(() => inventory.filter((p) => p.stock === 0).length, [inventory])
  const totalStock = useMemo(() => inventory.reduce((sum, p) => sum + p.stock, 0), [inventory])

  const filtered = useMemo(() => {
    return inventory.filter((p) => {
      if (filter === 'Featured' && !p.featured) return false
      if (filter === 'Out of stock' && p.stock > 0) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return `${p.title} ${p.category} ${p.description}`.toLowerCase().includes(q)
      }
      return true
    })
  }, [inventory, filter, search])

  const toggleFeatured = async (product: Product) => {
    const next = !product.featured
    setBusyId(product.id)
    setError('')
    try {
      const res = await fetch(`/api/admin/items/${product.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: next }),
      })
      if (!res.ok) throw new Error('Could not update featured status.')
      setInventory((cur) =>
        cur.map((item) => (item.id === product.id ? { ...item, featured: next } : item)),
      )
      showToast(next ? `Added "${product.title}" to homepage Featured` : `Removed "${product.title}" from Featured`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setBusyId(null)
    }
  }

  const adjustStock = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta)
    if (nextStock === product.stock) return
    setBusyId(product.id)
    setError('')
    try {
      const res = await fetch(`/api/admin/items/${product.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockQty: nextStock }),
      })
      if (!res.ok) throw new Error('Could not update stock.')
      setInventory((cur) =>
        cur.map((item) => (item.id === product.id ? { ...item, stock: nextStock } : item)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock update failed.')
    } finally {
      setBusyId(null)
    }
  }

  const updateOrderStatus = async (orderId: string, status: string) => {
    setBusyId(orderId)
    setError('')
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error('Could not update order status.')
      setOrders((cur) => cur.map((o) => (o.id === orderId ? { ...o, status } : o)))
      showToast(`Order marked as ${status}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.')
    } finally {
      setBusyId(null)
    }
  }

  const deleteProduct = async (product: Product) => {
    setBusyId(product.id)
    setError('')
    try {
      const res = await fetch(`/api/admin/items/${product.id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) throw new Error('Could not delete product.')
      setInventory((cur) => cur.filter((item) => item.id !== product.id))
      setConfirmDeleteId(null)
      showToast(`Deleted "${product.title}"`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
    } finally {
      setBusyId(null)
    }
  }

  const toggleColor = (color: ProductColor) => {
    const hex = color.hex.toUpperCase()
    setSelectedColors((cur) => {
      const exists = cur.some((c) => c.hex.toUpperCase() === hex)
      if (exists) {
        return cur.length > 1 ? cur.filter((c) => c.hex.toUpperCase() !== hex) : cur
      }
      if (cur.length >= 8) {
        showToast('Up to 8 colors per product')
        return cur
      }
      return [...cur, { name: color.name, hex }]
    })
  }

  const addCustomColor = () => {
    const hex = customHex.trim().toUpperCase()
    if (!/^#[0-9A-F]{6}$/.test(hex)) return
    const label = customName.trim() || hex
    setSelectedColors((cur) => {
      if (cur.some((c) => c.hex.toUpperCase() === hex) || cur.length >= 8) return cur
      return [...cur, { name: label, hex }]
    })
    setCustomName('')
  }

  const extractColorsFromPhoto = async (sourceDataUrl: string) => {
    if (!sourceDataUrl) return
    setExtractingColors(true)
    try {
      // Downscale to a compact 128x128 PNG so Java ImageIO decodes reliably (even from WebP)
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = sourceDataUrl
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Could not read photo'))
      })
      const canvas = document.createElement('canvas')
      canvas.width = 128
      canvas.height = 128
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, 0, 0, 128, 128)
      const pngDataUrl = canvas.toDataURL('image/png')

      const res = await fetch('/api/admin/colors/extract', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: pngDataUrl }),
      })
      if (!res.ok) throw new Error('Could not extract colors from photo.')
      const detected: ProductColor[] = await res.json()
      setExtractedColors(detected)
      if (detected.length > 0) {
        setSelectedColors(detected)
        showToast(`Picked ${detected.length} colors from photo`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Color extraction failed.')
    } finally {
      setExtractingColors(false)
    }
  }

  const chooseFile = (file: File) => {
    if (
      file.size > 5 * 1024 * 1024 ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ) {
      setError('Use a PNG, JPG, or WebP image under 5MB.')
      return
    }
    setCropFile(URL.createObjectURL(file))
  }

  const saveNewItem = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/admin/items', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          priceCents: Math.round(Number(price) * 100),
          stockQty: Math.max(0, Number(stock)),
          category,
          imageUrl:
            preview ||
            'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=900&q=85',
          badge: null,
          colors: selectedColors,
          featured,
          published: true,
        }),
      })
      if (!res.ok) throw new Error('Item could not be saved.')
      const created: ApiItem = await res.json()
      setInventory((cur) => [toProduct(created), ...cur])
      setTitle('')
      setDescription('')
      setPreview('')
      setExtractedColors([])
      setSelectedColors([{ name: 'Obsidian', hex: '#1E2229' }])
      setPrice('148')
      setStock('25')
      setFeatured(true)
      setAdding(false)
      showToast(`Published "${created.title}"`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save item.')
    } finally {
      setSaving(false)
    }
  }

  const signOut = async () => {
    setError('')
    try {
      await onLogout()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out.')
    }
  }

  return (
    <main className="adm">
      <header className="adm-topbar">
        <button className="brand adm-brand" onClick={onStorefront}>
          <BrandMark size={34} />
          <span>MONO/VAULT</span>
        </button>

        <nav className="adm-tabs" aria-label="Admin navigation">
          {(
            [
              { id: 'Products', label: 'Products & Featured', icon: Package },
              { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'Orders', label: 'Orders', icon: Zap },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={tab === id && !adding ? 'active' : ''}
              onClick={() => {
                setAdding(false)
                setTab(id)
              }}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="adm-actions">
          <FlowActionButton label="Add product" variant="slate" onClick={() => setAdding(true)} />
          <button className="adm-ghost-btn" onClick={onStorefront} title="View live storefront">
            <ExternalLink size={14} />
            <span>Store</span>
          </button>
          <button className="adm-ghost-btn" onClick={() => void signOut()} title="Sign out">
            <LogOut size={14} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="adm-shell">
        {error && (
          <div className="adm-banner adm-banner-error" role="alert">
            <span>{error}</span>
            <button aria-label="Dismiss" onClick={() => setError('')}>
              <X size={15} />
            </button>
          </div>
        )}
        {toast && <div className="adm-toast">{toast}</div>}

        {adding ? (
          <section className="adm-panel">
            <div className="adm-panel-head">
              <div>
                <span className="adm-kicker">NEW PRODUCT</span>
                <h1>Add to Catalog</h1>
              </div>
              <button className="adm-ghost-btn" onClick={() => setAdding(false)}>
                <X size={15} /> Cancel
              </button>
            </div>

            <form className="adm-editor" onSubmit={saveNewItem}>
              <div className="adm-upload-col">
                <span className="adm-field-label">Product photo</span>
                {preview ? (
                  <div className="adm-preview">
                    <img src={preview} alt="Product preview" />
                    <div className="adm-preview-actions">
                      <label className="adm-replace-btn">
                        Change photo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => e.target.files?.[0] && chooseFile(e.target.files[0])}
                        />
                      </label>
                      <button
                        type="button"
                        className="adm-extract-btn"
                        disabled={extractingColors}
                        onClick={() => void extractColorsFromPhoto(preview)}
                      >
                        <Sparkles size={14} />
                        {extractingColors ? 'Scanning…' : 'Pick colors'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="adm-dropzone">
                    <Plus size={24} />
                    <strong>Upload product photo</strong>
                    <span>PNG, JPG or WebP · max 5MB</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => e.target.files?.[0] && chooseFile(e.target.files[0])}
                    />
                  </label>
                )}
              </div>

              <div className="adm-form-col">
                <label className="adm-field">
                  <span>Product name</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Arc Field Jacket"
                    maxLength={70}
                    required
                  />
                </label>

                <div className="adm-field-grid">
                  <label className="adm-field">
                    <span>Category</span>
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option>Outerwear</option>
                      <option>Tops</option>
                      <option>Footwear</option>
                      <option>Accessories</option>
                    </select>
                  </label>
                  <label className="adm-field">
                    <span>Price ($)</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      required
                    />
                  </label>
                  <label className="adm-field">
                    <span>Stock qty</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      required
                    />
                  </label>
                </div>

                <label className="adm-field">
                  <span>Description</span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short, clear description shown on the product card..."
                    maxLength={220}
                  />
                </label>

                <div className="adm-color-section">
                  <div className="adm-color-head">
                    <span>Colors ({selectedColors.length}/8)</span>
                    {extractedColors.length > 0 && (
                      <small>Auto-picked from photo</small>
                    )}
                  </div>

                  <div className="adm-selected-colors">
                    {selectedColors.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        className="adm-color-chip"
                        onClick={() => toggleColor(c)}
                        title="Click to remove"
                      >
                        <i style={{ background: c.hex }} />
                        <span>{c.name}</span>
                        <X size={12} />
                      </button>
                    ))}
                  </div>

                  <div className="adm-palette-grid" aria-label="24 base colors">
                    {baseColors.map((c) => {
                      const active = selectedColors.some(
                        (s) => s.hex.toUpperCase() === c.hex.toUpperCase(),
                      )
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          className={`adm-swatch${active ? ' active' : ''}`}
                          style={{ '--swatch': c.hex } as React.CSSProperties}
                          title={`${c.name} (${c.hex})`}
                          aria-label={`${c.name}${active ? ' selected' : ''}`}
                          aria-pressed={active}
                          onClick={() => toggleColor(c)}
                        />
                      )
                    })}
                  </div>

                  <div className="adm-custom-color">
                    <label className="adm-picker-input" title="Choose custom hex color">
                      <Pipette size={14} />
                      <input
                        type="color"
                        value={customHex}
                        onChange={(e) => setCustomHex(e.target.value)}
                      />
                      <span>{customHex.toUpperCase()}</span>
                    </label>
                    <input
                      type="text"
                      className="adm-color-name-input"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Custom color name (optional)"
                      maxLength={40}
                    />
                    <button
                      type="button"
                      className="adm-add-color-btn"
                      onClick={addCustomColor}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </div>

                <label className="adm-feature-check">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                  />
                  <div>
                    <strong>Feature on homepage</strong>
                    <span>Appears in the Featured section on the main page.</span>
                  </div>
                </label>

                <button className="adm-submit-btn" disabled={saving || !title.trim()}>
                  {saving ? 'Publishing…' : 'Publish product'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </form>

            {cropFile && (
              <ImageCropper
                file={cropFile}
                onClose={() => setCropFile('')}
                onConfirm={(blob) => {
                  const reader = new FileReader()
                  reader.onloadend = () => {
                    if (typeof reader.result === 'string') {
                      setPreview(reader.result)
                      void extractColorsFromPhoto(reader.result)
                    }
                  }
                  reader.readAsDataURL(blob)
                  setCropFile('')
                }}
              />
            )}
          </section>
        ) : tab === 'Products' ? (
          <>
            <section className="adm-stats">
              <div className="adm-stat">
                <span>TOTAL PRODUCTS</span>
                <strong>{inventory.length}</strong>
              </div>
              <div className="adm-stat adm-stat-highlight">
                <span>FEATURED ON HOME</span>
                <strong>{featuredCount}</strong>
              </div>
              <div className="adm-stat">
                <span>TOTAL STOCK</span>
                <strong>{totalStock}</strong>
              </div>
              <div className="adm-stat">
                <span>OUT OF STOCK</span>
                <strong>{outOfStockCount}</strong>
              </div>
            </section>

            <section className="adm-panel">
              <div className="adm-toolbar">
                <div className="adm-filter-pills">
                  {(['All', 'Featured', 'Out of stock'] as const).map((item) => (
                    <button
                      key={item}
                      className={filter === item ? 'active' : ''}
                      onClick={() => setFilter(item)}
                    >
                      {item}
                      {item === 'Featured' && <em>{featuredCount}</em>}
                    </button>
                  ))}
                </div>
                <label className="adm-search">
                  <Search size={15} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products…"
                    aria-label="Search products"
                  />
                </label>
              </div>

              {loading ? (
                <p className="adm-empty">Loading catalog…</p>
              ) : filtered.length === 0 ? (
                <p className="adm-empty">No products match this view.</p>
              ) : (
                <div className="adm-list">
                  {filtered.map((product) => {
                    const isBusy = busyId === product.id
                    return (
                      <article className="adm-row" key={product.id}>
                        <img src={product.image} alt={product.title} />
                        <div className="adm-row-main">
                          <strong>{product.title}</strong>
                          <span className="adm-row-sub">
                            <span className="adm-row-cat">{product.category}</span>
                            <b className="adm-row-price">${product.price}</b>
                            <span className="adm-row-dots" aria-label="Available colors">
                              {product.colors.slice(0, 4).map((c) => (
                                <i key={c.hex} style={{ background: c.hex }} title={c.name} />
                              ))}
                              {product.colors.length > 4 && (
                                <em className="adm-row-more" title={`${product.colors.length} colors total`}>
                                  +{product.colors.length - 4}
                                </em>
                              )}
                            </span>
                          </span>
                        </div>

                        <div className="adm-stepper" aria-label={`Stock for ${product.title}`}>
                          <button
                            disabled={isBusy || product.stock === 0}
                            onClick={() => void adjustStock(product, -1)}
                            aria-label="Decrease stock"
                          >
                            <Minus size={13} />
                          </button>
                          <span className={product.stock === 0 ? 'empty' : ''}>
                            {product.stock} in stock
                          </span>
                          <button
                            disabled={isBusy}
                            onClick={() => void adjustStock(product, 1)}
                            aria-label="Increase stock"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <button
                          className={`adm-star-btn${product.featured ? ' active' : ''}`}
                          aria-pressed={product.featured}
                          disabled={isBusy}
                          onClick={() => void toggleFeatured(product)}
                        >
                          <Star size={14} fill={product.featured ? 'currentColor' : 'none'} />
                          <span>{product.featured ? 'Featured' : 'Feature'}</span>
                        </button>

                        {confirmDeleteId === product.id ? (
                          <div className="adm-confirm-del">
                            <button
                              className="adm-del-yes"
                              disabled={isBusy}
                              onClick={() => void deleteProduct(product)}
                            >
                              Delete
                            </button>
                            <button
                              className="adm-del-no"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            className="adm-icon-btn"
                            aria-label={`Delete ${product.title}`}
                            title="Delete product"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(product.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        ) : tab === 'Overview' ? (
          <section className="adm-overview">
            <div className="adm-stats">
              <div className="adm-stat adm-stat-dark">
                <span>ACTIVE ORDERS</span>
                <strong>{metrics?.activeSales ?? 0}</strong>
              </div>
              <div className="adm-stat">
                <span>NET REVENUE</span>
                <strong>${Math.round((metrics?.revenueCents ?? 0) / 100).toLocaleString()}</strong>
              </div>
              <div className="adm-stat">
                <span>UNITS SOLD</span>
                <strong>{metrics?.unitsSold ?? 0}</strong>
              </div>
              <div className="adm-stat">
                <span>STORE HEALTH</span>
                <strong>{metrics?.score ?? 100}/100</strong>
              </div>
            </div>

            <div className="adm-panel">
              <div className="adm-panel-head">
                <div>
                  <span className="adm-kicker">HOMEPAGE CURATION</span>
                  <h2>Currently Featured ({featuredCount})</h2>
                </div>
                <button className="adm-ghost-btn" onClick={() => setTab('Products')}>
                  Manage all <ArrowRight size={14} />
                </button>
              </div>
              {featuredCount === 0 ? (
                <p className="adm-empty">
                  No featured items selected yet. Star any product in Products & Featured to display it on the homepage.
                </p>
              ) : (
                <div className="adm-featured-strip">
                  {inventory
                    .filter((p) => p.featured)
                    .map((p) => (
                      <div className="adm-mini-card" key={p.id}>
                        <img src={p.image} alt={p.title} />
                        <div>
                          <strong>{p.title}</strong>
                          <span>
                            ${p.price} · {p.stock} left
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </section>
        ) : orders.length === 0 ? (
          <section className="adm-panel adm-orders-empty">
            <Package size={32} />
            <h2>No orders yet</h2>
            <p>Completed storefront checkouts will appear here automatically.</p>
          </section>
        ) : (
          <section className="adm-panel">
            <div className="adm-panel-head">
              <div>
                <span className="adm-kicker">SALES LOG</span>
                <h2>Orders ({orders.length})</h2>
              </div>
            </div>
            <div className="adm-list">
              {orders.map((order) => (
                <article className="adm-order-row" key={order.id}>
                  <div className="adm-order-id">
                    <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                    <span>
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Recent'}
                    </span>
                  </div>
                  <div className="adm-order-info">
                    <strong>{order.customerEmail}</strong>
                    <span>
                      {order.items.map((l) => `${l.quantity}× ${l.title}`).join(', ') || 'No items'}
                    </span>
                  </div>
                  <b className="adm-order-total">${Math.round(order.totalCents / 100)}</b>
                  <select
                    className={`adm-status-select status-${order.status}`}
                    aria-label={`Status for order ${order.id.slice(0, 8)}`}
                    value={order.status}
                    disabled={busyId === order.id}
                    onChange={(e) => void updateOrderStatus(order.id, e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="shipped">Shipped</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
