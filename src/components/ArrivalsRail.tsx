import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { Product } from '../types'

type ArrivalsRailProps = {
  products: Product[]
  loading: boolean
  onSelect: (product: Product) => void
}

export default function ArrivalsRail({ products, loading, onSelect }: ArrivalsRailProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={sectionRef}
      className={`rail-section${revealed ? ' is-revealed' : ''}`}
    >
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
            onClick={() => railRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            aria-label="Next"
            onClick={() => railRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      <div className="product-rail" ref={railRef}>
        {loading && products.length === 0
          ? Array.from({ length: 5 }, (_, i) => (
              <div className="rail-card rail-skeleton" key={i} aria-hidden="true" />
            ))
          : products.slice(0, 5).map((p, i) => (
              <article className="rail-card" key={p.id} onClick={() => onSelect(p)}>
                {p.badge && <span className="badge">{p.badge}</span>}
                <span className="rail-index">0{i + 1}</span>
                <img src={p.image} alt={p.title} loading="lazy" />
                <div className="rail-meta">
                  <strong>{p.title}</strong>
                  <span>${p.price}</span>
                </div>
              </article>
            ))}
      </div>
    </section>
  )
}
