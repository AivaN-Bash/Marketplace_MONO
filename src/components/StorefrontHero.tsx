import { useEffect, useRef, type CSSProperties } from 'react'
import './StorefrontHero.css'

type StorefrontHeroProps = {
  onScrollToCatalog: () => void
}

const TITLE = 'POISE'
const BG_DUOMO = '/hero-duomo-hd.webp'
const CHAR_SPRITE = '/hero-poise-char.webp'

type Bird = {
  x: number
  y: number
  vx: number
  vy: number
  scale: number
  wingPhase: number
  wingSpeed: number
  alpha: number
  tint: string
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export default function StorefrontHero({ onScrollToCatalog }: StorefrontHeroProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = section.clientWidth
    let height = section.clientHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = section.clientWidth
      height = section.clientHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    // Exact outstretched left-palm launch point on desktop & mobile
    const palmOrigin = () => {
      const isMobile = width <= 640
      return {
        x: width * (isMobile ? 0.86 : 0.63),
        y: height * (isMobile ? 0.57 : 0.54),
      }
    }

    const birds: Bird[] = []

    const spawnBird = (delayOffset = 0) => {
      const { x, y } = palmOrigin()
      birds.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: 82 + Math.random() * 48,
        vy: -(52 + Math.random() * 34),
        scale: 0.72 + Math.random() * 0.34,
        wingPhase: delayOffset,
        wingSpeed: 9.2 + Math.random() * 2.4,
        alpha: 0,
        tint: Math.random() > 0.45 ? '#3b4a5e' : '#53647a',
      })
    }

    // Immediate first bird + steady seamless loop
    const introTimer = window.setTimeout(() => {
      spawnBird(0)
      window.setTimeout(() => spawnBird(1.8), 420)
    }, 650)

    const loopTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && birds.length < 4) {
        spawnBird(Math.random() * Math.PI * 2)
      }
    }, 3400)

    const drawBird = (b: Bird) => {
      const flap = Math.sin(b.wingPhase)
      const tilt = clamp(b.vy / 250, -0.35, 0.2)

      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.scale(b.scale, b.scale)
      ctx.rotate(tilt)
      ctx.globalAlpha = b.alpha

      // Body
      ctx.fillStyle = b.tint
      ctx.beginPath()
      ctx.ellipse(0, 0, 12, 4.4, -0.1, 0, Math.PI * 2)
      ctx.fill()

      // Tail
      ctx.beginPath()
      ctx.moveTo(-10, 0)
      ctx.lineTo(-20, -3.5)
      ctx.lineTo(-19, 3.2)
      ctx.closePath()
      ctx.fill()

      // Head
      ctx.beginPath()
      ctx.arc(12, -2.5, 3.4, 0, Math.PI * 2)
      ctx.fill()

      // Back wing
      ctx.beginPath()
      ctx.moveTo(-2, -1)
      ctx.quadraticCurveTo(2, -22 * flap - 8, -13, -18 * flap - 5)
      ctx.quadraticCurveTo(-8, -6 * flap - 2, -5, 1)
      ctx.closePath()
      ctx.fillStyle = 'rgba(42, 54, 70, 0.72)'
      ctx.fill()

      // Front wing
      ctx.beginPath()
      ctx.moveTo(2, -1)
      ctx.quadraticCurveTo(6, -26 * flap - 6, -11, -21 * flap - 3)
      ctx.quadraticCurveTo(-5, -8 * flap, -3, 2)
      ctx.closePath()
      ctx.fillStyle = b.tint
      ctx.fill()

      ctx.restore()
    }

    let raf = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      ctx.clearRect(0, 0, width, height)

      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i]
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.vy -= 4.5 * dt
        b.wingPhase += b.wingSpeed * dt
        b.alpha = Math.min(0.9, b.alpha + dt * 2.6)
        drawBird(b)
        if (b.x > width + 80 || b.y < -80) {
          birds.splice(i, 1)
        }
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(introTimer)
      window.clearInterval(loopTimer)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <section className="poise-hero" ref={sectionRef} aria-labelledby="poise-title">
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

      {/* Static Full-HD empty Milan Duomo background */}
      <figure className="poise-photo">
        <img
          src={BG_DUOMO}
          alt="Milan Duomo cathedral across a rainy stone piazza"
          fetchPriority="high"
        />
      </figure>

      {/* Static Full-HD woman seamlessly graded & blended into the piazza */}
      <div className="poise-char-wrap" aria-hidden="true">
        <img
          className="poise-char-sprite"
          src={CHAR_SPRITE}
          alt="Woman in powder-blue wool coat releasing birds in front of the cathedral"
          fetchPriority="high"
        />
      </div>

      {/* Seamless looping bird flight canvas */}
      <canvas className="poise-live2d-canvas" ref={canvasRef} aria-hidden="true" />

      <div className="poise-scrim" aria-hidden="true" />

      <div className="poise-cta">
        <button
          type="button"
          className="poise-scroll-cue"
          onClick={onScrollToCatalog}
          aria-label="Scroll down to collection"
        >
          <span className="poise-scroll-text">Scroll down</span>
          <span className="poise-scroll-triangles" aria-hidden="true">
            <svg className="poise-tri poise-tri-1" viewBox="0 0 16 10" width="14" height="9">
              <path d="M1.5 1.5 L8 8.2 L14.5 1.5 Z" />
            </svg>
            <svg className="poise-tri poise-tri-2" viewBox="0 0 16 10" width="10" height="6">
              <path d="M1.5 1.5 L8 8.2 L14.5 1.5 Z" />
            </svg>
          </span>
        </button>
      </div>
    </section>
  )
}
