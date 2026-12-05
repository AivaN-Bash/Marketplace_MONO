import { useEffect, useRef, type CSSProperties } from 'react'
import { ArrowDown } from 'lucide-react'
import type { Product } from '../types'
import './StorefrontHero.css'

type StorefrontHeroProps = {
  featuredProduct?: Product
  onScrollToCatalog: () => void
}

const TITLE = 'POISE'
const HERO_PHOTO = '/hero-poise.jpg'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Drives the scroll + pointer parallax with a single eased rAF loop.
 * Values are written as CSS custom properties so all motion stays on the
 * compositor (transform / opacity only) and the loop sleeps when idle.
 */
function useHeroMotion(sectionRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const finePointer = window.matchMedia('(pointer: fine)').matches
    const target = { scroll: 0, px: 0, py: 0 }
    const current = { scroll: 0, px: 0, py: 0 }
    let raf = 0

    const tick = () => {
      let moving = false
      for (const key of Object.keys(target) as (keyof typeof target)[]) {
        const delta = target[key] - current[key]
        if (Math.abs(delta) > 0.0004) {
          current[key] += delta * 0.085
          moving = true
        } else {
          current[key] = target[key]
        }
      }
      el.style.setProperty('--scroll', current.scroll.toFixed(4))
      el.style.setProperty('--px', current.px.toFixed(4))
      el.style.setProperty('--py', current.py.toFixed(4))
      raf = moving ? requestAnimationFrame(tick) : 0
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      const rect = el.getBoundingClientRect()
      target.scroll = clamp(-rect.top / rect.height, 0, 1)
      kick()
    }
    const onPointerMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      target.px = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1)
      target.py = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1)
      kick()
    }
    const onPointerLeave = () => {
      target.px = 0
      target.py = 0
      kick()
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    if (finePointer) {
      el.addEventListener('pointermove', onPointerMove)
      el.addEventListener('pointerleave', onPointerLeave)
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [sectionRef])
}

export default function StorefrontHero({
  featuredProduct,
  onScrollToCatalog,
}: StorefrontHeroProps) {
  const sectionRef = useRef<HTMLElement>(null)
  useHeroMotion(sectionRef)

  return (
    <section className="poise-hero" ref={sectionRef} aria-labelledby="poise-title">
      <div className="poise-paper" aria-hidden="true" />

      <figure className="poise-photo">
        <div className="poise-photo-inner">
          <img
            src={HERO_PHOTO}
            alt="Woman in a powder-blue wool coat releasing a pigeon in front of a gothic cathedral"
            fetchPriority="high"
            decoding="async"
          />
        </div>
      </figure>

      <h1 className="poise-title" id="poise-title" aria-label="Poise">
        {TITLE.split('').map((letter, index) => (
          <span key={index} aria-hidden="true" style={{ '--i': index } as CSSProperties}>
            {letter}
          </span>
        ))}
      </h1>

      <p className="poise-haiku">
        <span>Blue wool drifts past ancient stone,</span>
        <span>soft wings rising on the long way home.</span>
      </p>

      {featuredProduct && (
        <aside className="poise-featured" aria-label="Featured product">
          <div className="poise-featured-card">
            <div className="poise-featured-frame">
              <img src={featuredProduct.image} alt={featuredProduct.title} />
            </div>
            <span className="poise-featured-label">FEATURED / 01</span>
            <span className="poise-featured-meta">
              <strong>{featuredProduct.title}</strong>
              <b>${featuredProduct.price}</b>
            </span>
          </div>
        </aside>
      )}

      <div className="poise-cta">
        <span className="poise-kicker">
          <em>01</em> / Curated drop
        </span>
        <button className="poise-button" onClick={onScrollToCatalog}>
          Scroll to collection
          <span className="poise-button-icon">
            <ArrowDown size={16} />
          </span>
        </button>
      </div>
    </section>
  )
}
