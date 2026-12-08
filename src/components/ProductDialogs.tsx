import { useEffect, useState } from 'react'
import Cropper from 'react-easy-crop'
import { ArrowRight, Plus, X } from 'lucide-react'
import type { Product } from '../types'

type CropArea = { x: number; y: number; width: number; height: number }

export function ImageCropper({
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
    canvas.width = 900
    canvas.height = Math.round(900 / aspect)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (blob) onConfirm(blob)
      },
      'image/webp',
      0.78,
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
              onChange={(event) => setZoom(Number(event.target.value))}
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

export function ItemModal({
  product,
  canAdd,
  onClose,
  onAdd,
  onBuy,
}: {
  product: Product
  canAdd: boolean
  onClose: () => void
  onAdd: (product: Product) => void
  onBuy: (product: Product) => void
}) {
  const palette = product.colors?.length ? product.colors : [{ name: 'Obsidian', hex: '#1E2229' }]
  const [chosenIndex, setChosenIndex] = useState(0)
  useEffect(() => {
    setChosenIndex(0)
  }, [product.id])
  const chosen = palette[chosenIndex] ?? palette[0]
  const productWithColor: Product = { ...product, selectedColor: chosen.name }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="item-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" aria-label="Close product details" onClick={onClose}>
          <X size={18} />
        </button>
        <div className="modal-image">
          <img src={product.image} alt={product.title} />
        </div>
        <div className="modal-info">
          <div className="modal-body">
            <span className="modal-category">{product.category}</span>
            <h2>{product.title}</h2>
            <p>{product.description}</p>
            <div className="spec-row">
              <span>STOCK</span>
              <strong>{product.stock > 0 ? `${product.stock} available` : 'Sold out'}</strong>
            </div>
            <div className="spec-row spec-row-colors">
              <div className="spec-color-head">
                <span>COLOR</span>
                <strong>{chosen.name}</strong>
              </div>
              <div className="modal-swatches" role="radiogroup" aria-label="Choose color">
                {palette.map((color, idx) => (
                  <button
                    key={`${color.hex}-${idx}`}
                    type="button"
                    role="radio"
                    aria-checked={idx === chosenIndex}
                    aria-label={color.name}
                    title={color.name}
                    className={`modal-swatch${idx === chosenIndex ? ' active' : ''}`}
                    style={{ '--swatch': color.hex } as React.CSSProperties}
                    onClick={() => setChosenIndex(idx)}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="modal-buy">
            <strong>${product.price}</strong>
            <div className="modal-buy-actions">
              <button disabled={!canAdd} onClick={() => onAdd(productWithColor)}>
                {product.stock === 0 ? 'Sold out' : 'Add to bag'} <Plus size={15} />
              </button>
              <button disabled={!canAdd} onClick={() => onBuy(productWithColor)}>
                Buy with QR <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
