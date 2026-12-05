import { ArrowDown } from 'lucide-react'
import type { Product } from '../types'

type StorefrontHeroProps = {
  featuredProduct?: Product
  onScrollToCatalog: () => void
}

export default function StorefrontHero({
  featuredProduct,
  onScrollToCatalog,
}: StorefrontHeroProps) {
  return (
    <section className="hero-section">
      <div className="grain" />
      <div className="orb orb-one" />
      <div className="orb orb-two" />
      <div className="city-silhouette" aria-hidden="true" />
      <div className="hero-copy">
        <div className="hero-kicker">
          <span>01</span> / CURATED DROP
        </div>
        <h1 className="hero-title">
          <span className="hero-title-line">
            <span>RANGE</span>
          </span>
          <span className="hero-title-line">
            <em>STATE</em>
          </span>
        </h1>
        <p>Everyday pieces made for the long way home.</p>
        <button className="hero-button" onClick={onScrollToCatalog}>
          Scroll to collection <ArrowDown size={18} />
        </button>
      </div>
      <div className="hero-model">
        <span className="hero-script" aria-hidden="true">
          Worn on repeat
        </span>
        <img
          src={
            featuredProduct?.image ??
            'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1100&q=90'
          }
          alt={
            featuredProduct
              ? `Featured ${featuredProduct.title}`
              : 'Model wearing the featured collection'
          }
        />
      </div>
      <div className="hero-spec">
        <span>FEATURED / 01</span>
        <strong>{featuredProduct?.title.toUpperCase() ?? 'CURATED SELECTION'}</strong>
        {featuredProduct && <b>${featuredProduct.price}</b>}
      </div>
    </section>
  )
}
