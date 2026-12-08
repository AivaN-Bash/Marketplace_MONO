import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import { ChevronDown } from 'lucide-react'
import './StorefrontHero.css'

type StorefrontHeroProps = {
  onScrollToCatalog: () => void
}

const TITLE = 'POISE'
const BG_DUOMO = '/hero-poise-fg.webp'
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

type Feather = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  angle: number
  swayPhase: number
  swaySpeed: number
  alpha: number
}

type Mote = {
  x: number
  y: number
  r: number
  vy: number
  phase: number
  alpha: number
  depth: number
  warm: boolean
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export default function StorefrontHero({ onScrollToCatalog }: StorefrontHeroProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const spawnRef = useRef<((count?: number, originX?: number, originY?: number) => void) | null>(
    null,
  )

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const finePointer = window.matchMedia('(pointer: fine)').matches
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

    // Smooth 2.5D pointer/idle parallax state
    const target = { px: 0, py: 0 }
    const current = { px: 0, py: 0 }

    const onPointerMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect()
      target.px = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1)
      target.py = clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1)
    }
    const onPointerLeave = () => {
      target.px = 0
      target.py = 0
    }

    if (finePointer) {
      section.addEventListener('pointermove', onPointerMove)
      section.addEventListener('pointerleave', onPointerLeave)
    }

    // Approximate outstretched palm coordinates in hero space
    const palmOrigin = () => {
      const isMobile = width <= 640
      return {
        x: width * (isMobile ? 0.78 : 0.59),
        y: height * (isMobile ? 0.57 : 0.54),
      }
    }

    const birds: Bird[] = []
    const feathers: Feather[] = Array.from({ length: 9 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 14,
      vy: 12 + Math.random() * 14,
      size: 4 + Math.random() * 4.5,
      angle: Math.random() * Math.PI * 2,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 1.1 + Math.random() * 1.2,
      alpha: 0.25 + Math.random() * 0.35,
    }))

    const motes: Mote[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.3 + Math.random() * 2.8,
      vy: -(6 + Math.random() * 12),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.34,
      depth: 0.5 + Math.random() * 1.1,
      warm: Math.random() > 0.35,
    }))

    const spawnBirds = (count = 1, ox?: number, oy?: number) => {
      const base = palmOrigin()
      const startX = ox ?? base.x
      const startY = oy ?? base.y
      for (let i = 0; i < count; i++) {
        const goLeft = Math.random() < 0.28
        const dir = goLeft ? -1 : 1
        birds.push({
          x: startX + (Math.random() - 0.5) * 24,
          y: startY + (Math.random() - 0.5) * 16,
          vx: dir * (78 + Math.random() * 64),
          vy: -(52 + Math.random() * 46),
          scale: 0.68 + Math.random() * 0.42,
          wingPhase: Math.random() * Math.PI * 2,
          wingSpeed: 9.5 + Math.random() * 3.5,
          alpha: 0,
          tint: i % 2 === 0 ? '#3a495e' : '#58687f',
        })
      }
      // Also puff 2 delicate feathers from the launch point
      for (let f = 0; f < Math.min(3, count + 1); f++) {
        feathers.push({
          x: startX + (Math.random() - 0.5) * 20,
          y: startY + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.3) * 28,
          vy: 14 + Math.random() * 16,
          size: 4.5 + Math.random() * 3.5,
          angle: Math.random() * Math.PI * 2,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 1.5 + Math.random() * 1.2,
          alpha: 0.58,
        })
      }
      if (feathers.length > 22) feathers.splice(0, feathers.length - 22)
    }

    spawnRef.current = spawnBirds

    // First graceful bird takes flight right after hero entrance!
    const introTimer = window.setTimeout(() => spawnBirds(2), 900)
    const ambientTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && birds.length < 4) {
        spawnBirds(1)
      }
    }, 5200)

    const drawBird = (b: Bird) => {
      const flap = Math.sin(b.wingPhase)
      const facing = b.vx >= 0 ? 1 : -1
      const tilt = clamp(b.vy / 260, -0.35, 0.25)

      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.scale(facing * b.scale, b.scale)
      ctx.rotate(tilt)
      ctx.globalAlpha = b.alpha

      // Soft body silhouette
      ctx.fillStyle = b.tint
      ctx.beginPath()
      ctx.ellipse(0, 0, 12, 4.4, -0.1, 0, Math.PI * 2)
      ctx.fill()

      // Tail fan
      ctx.beginPath()
      ctx.moveTo(-10, 0)
      ctx.lineTo(-20, -3.5)
      ctx.lineTo(-19, 3.2)
      ctx.closePath()
      ctx.fill()

      // Head + beak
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

      // Front wing (highlights with warm cream rim)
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
    let lastTime = performance.now()
    let elapsed = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      elapsed += dt

      // On touch/mobile devices, drive gentle cinematic camera breathing automatically
      const goalX = finePointer ? target.px : Math.sin(elapsed * 0.45) * 0.32
      const goalY = finePointer ? target.py : Math.cos(elapsed * 0.36) * 0.22
      current.px += (goalX - current.px) * 0.065
      current.py += (goalY - current.py) * 0.065

      section.style.setProperty('--px', current.px.toFixed(4))
      section.style.setProperty('--py', current.py.toFixed(4))

      ctx.clearRect(0, 0, width, height)

      // 1. Sunlit Blue Archive-style floating motes
      for (const m of motes) {
        m.y += m.vy * dt
        m.phase += dt * 1.1
        if (m.y < -12) {
          m.y = height + 12
          m.x = Math.random() * width
        }
        const mx = m.x + Math.sin(m.phase) * 14 - current.px * 18 * m.depth
        const my = m.y - current.py * 12 * m.depth
        const pulse = 0.65 + 0.35 * Math.sin(m.phase * 1.7)
        ctx.beginPath()
        ctx.arc(mx, my, m.r, 0, Math.PI * 2)
        ctx.fillStyle = m.warm
          ? `rgba(255, 246, 224, ${(m.alpha * pulse).toFixed(3)})`
          : `rgba(217, 161, 150, ${(m.alpha * pulse).toFixed(3)})`
        ctx.fill()
      }

      // 2. Drifting feathers
      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i]
        f.swayPhase += f.swaySpeed * dt
        f.x += (f.vx + Math.sin(f.swayPhase) * 22) * dt
        f.y += f.vy * dt
        f.angle += Math.sin(f.swayPhase) * 0.6 * dt
        if (f.y > height + 20) {
          f.y = -15
          f.x = Math.random() * width
        }
        ctx.save()
        ctx.translate(f.x - current.px * 14, f.y - current.py * 8)
        ctx.rotate(f.angle)
        ctx.globalAlpha = f.alpha
        ctx.fillStyle = '#f8f2e4'
        ctx.beginPath()
        ctx.ellipse(0, 0, f.size * 1.6, f.size * 0.45, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // 3. Flying pigeons
      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i]
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.vy -= 4 * dt // gentle upward thermal lift
        b.wingPhase += b.wingSpeed * dt
        b.alpha = Math.min(0.88, b.alpha + dt * 2.4)
        drawBird(b)
        if (b.x < -80 || b.x > width + 80 || b.y < -80) {
          birds.splice(i, 1)
        }
      }

      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(introTimer)
      window.clearInterval(ambientTimer)
      window.removeEventListener('resize', resize)
      section.removeEventListener('pointermove', onPointerMove)
      section.removeEventListener('pointerleave', onPointerLeave)
      spawnRef.current = null
    }
  }, [])

  const handleSkyClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    // Don't hijack clicks on buttons
    if ((e.target as HTMLElement).closest('button')) return
    const rect = sectionRef.current?.getBoundingClientRect()
    if (!rect) return
    spawnRef.current?.(2, e.clientX - rect.left, e.clientY - rect.top)
  }, [])

  return (
    <section
      className="poise-hero"
      ref={sectionRef}
      aria-labelledby="poise-title"
      onClick={handleSkyClick}
    >
      <div className="poise-paper" aria-hidden="true" />
      <div className="poise-sunbeams" aria-hidden="true" />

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

      {/* Layer 2: Full-HD Milan Duomo with soft depth-of-field & counter-parallax */}
      <figure className="poise-photo">
        <img
          src={BG_DUOMO}
          alt="Milan Duomo cathedral rising behind a rainy stone piazza"
          fetchPriority="high"
        />
      </figure>

      {/* Layer 3: Razor-sharp Full-HD Live2D character sprite with breathing + 2.5D parallax */}
      <div className="poise-char-wrap" aria-hidden="true">
        <img
          className="poise-char-sprite"
          src={CHAR_SPRITE}
          alt="Woman in powder-blue wool coat releasing birds in front of the cathedral"
          fetchPriority="high"
        />
      </div>

      {/* Layer 4: 60fps Live2D atmosphere (flying birds, feathers, sunlit motes) */}
      <canvas className="poise-live2d-canvas" ref={canvasRef} aria-hidden="true" />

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
