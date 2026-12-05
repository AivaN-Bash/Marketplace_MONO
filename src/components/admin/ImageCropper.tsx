import { useState } from 'react'
import Cropper from 'react-easy-crop'
import { X } from 'lucide-react'

type CropArea = { x: number; y: number; width: number; height: number }

type ImageCropperProps = {
  file: string
  onClose: () => void
  onConfirm: (blob: Blob) => void
}

export default function ImageCropper({ file, onClose, onConfirm }: ImageCropperProps) {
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
      0.84,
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
          <button aria-label="Close cropper" onClick={onClose}>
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
