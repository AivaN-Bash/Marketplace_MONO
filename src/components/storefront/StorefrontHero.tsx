import type { CSSProperties } from 'react'
import { ChevronDown } from 'lucide-react'
import './StorefrontHero.css'

type StorefrontHeroProps = {
  onScrollToCatalog: () => void
}

const TITLE = 'POISE'
// Photo with the sky cut out, so the title shows through the sky while
// staying behind the cathedral spires and the model.
const HERO_PHOTO = '/hero-poise-fg.webp'

export default function StorefrontHero({ onScrollToCatalog }: StorefrontHeroProps) {
  return (
    <section className="poise-hero" aria-labelledby="poise-title">
      <div className="poise-paper" aria-hidden="true" />

      <p className="poise-haiku">
        Blue wool drifts past ancient stone, soft wings rising on the long way home.
      </p>

      <h1 className="poise-title" id="poise-title" aria-label="Poise">
        {TITLE.split('').map((letter, index) => (
          <span key={index} aria-hidden="true" style={{ '--i': index } as CSSProperties}>
            {letter}
          </span>
        ))}
      </h1>

      <figure className="poise-photo">
        <img
          src={HERO_PHOTO}
          alt="Woman in a powder-blue wool coat releasing a pigeon in front of a gothic cathedral"
          fetchPriority="high"
        />
      </figure>

      <div className="poise-scrim" aria-hidden="true" />

      <div className="poise-cta">
        <button className="poise-button" onClick={onScrollToCatalog}>
          <span>Explore collection</span>
          <ChevronDown className="poise-button-chevron" size={16} strokeWidth={1.75} />
        </button>
      </div>
    </section>
  )
}
