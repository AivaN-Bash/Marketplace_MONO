import { useRef } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { Product } from '../../types'

type ArrivalsRailProps = {
  products: Product[]
  onSelect: (product: Product) => void
}

export default function ArrivalsRail({ products, onSelect }: ArrivalsRailProps) {
  const railRef = useRef<HTMLDivElement>(null)

  const scrollRail = (delta: number) => {
    railRef.current?.scrollBy({ left: delta, behavior: 'smooth' })
  }

  return (
    <section className="rail-section">
      <div className="rail-heading">
        <div>
          <span className="section-kicker">01 / New Arrivals</span>
          <h2>The Current Edit</h2>
          <p className="section-subtitle">Fresh finds curated for everyday wear.</p>
        </div>
        <div className="rail-controls">
          <button aria-label="Previous" onClick={() => scrollRail(-320)}>
            <ArrowLeft size={17} />
          </button>
          <button aria-label="Next" onClick={() => scrollRail(320)}>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>

      <div className="product-rail" ref={railRef}>
        {products.slice(0, 5).map((product, index) => (
          <article className="rail-card" key={product.id} onClick={() => onSelect(product)}>
            {product.badge && <span className="badge">{product.badge}</span>}
            <span className="rail-index">0{index + 1}</span>
            <img src={product.image} alt={product.title} />
            <div className="rail-meta">
              <strong>{product.title}</strong>
              <span>${product.price}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
