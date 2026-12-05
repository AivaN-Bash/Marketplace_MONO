import { useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { toProduct } from '../../lib/products'
import type { ApiItem, Product } from '../../types'
import ImageCropper from './ImageCropper'

type AdminItemEditorProps = {
  onCancel: () => void
  onCreated: (product: Product) => void
}

export default function AdminItemEditor({ onCancel, onCreated }: AdminItemEditorProps) {
  const [cropFile, setCropFile] = useState('')
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('148')
  const [stock, setStock] = useState('100')
  const [category, setCategory] = useState('Outerwear')
  const [featured, setFeatured] = useState(false)
  const [saving, setSaving] = useState(false)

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
      onCreated(toProduct(created))
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to save item')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard editor-view">
      <div className="dashboard-top">
        <div>
          <span className="section-kicker">Inventory · New</span>
          <h1>Add Item</h1>
          <p className="section-subtitle">Create a new product listing for the storefront.</p>
        </div>
        <button className="date-button" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="item-editor">
        <div className="image-editor">
          <span>PRODUCT IMAGE</span>
          {preview ? (
            <div className="image-preview-wrap">
              <img src={preview} alt="Cropped product" />
              <label className="replace-image-btn">
                Replace photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => e.target.files?.[0] && chooseFile(e.target.files[0])}
                />
              </label>
            </div>
          ) : (
            <label className="drop-zone">
              <Plus size={22} />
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
              Price ($)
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
              <small>Marks this item as the primary featured pick.</small>
            </span>
          </label>
          <button className="save-item" disabled={saving || !title.trim()} onClick={saveItem}>
            {saving ? 'Saving…' : 'Publish item'}
            <ArrowRight size={16} />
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
  )
}
