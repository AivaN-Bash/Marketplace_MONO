import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'
import { ArrowRight } from 'lucide-react'
import './DispatchOrderButton.css'

export type DispatchPhase = 'idle' | 'running' | 'done'

type DispatchOrderButtonProps = {
  label?: string
  doneLabel?: string
  disabled?: boolean
  /** Runs the real checkout request. Resolves true if order succeeded, false to abort & reset. */
  onCheckout: () => Promise<boolean>
  /** Fires right when the van finishes departing and the green tick lands. */
  onAnimationDone?: () => void
}

/* ---- Geometry in SVG viewBox (332 x 58) ---- */
const OFF_LEFT = -132
const PARKED = 52
const OFF_RIGHT = 352
const BAY_X = PARKED + 46
const ROAD_X = 91
const ROAD_Y = 34.5
const FLOOR_Y = 23
const PARCEL_START_Y = -12
const WHEEL_DEG = 7.639
const PITCH_OX = 77.5
const PITCH_OY = 33
const SHUTTER_TOP = 7.5
const BAY_H = 23

type Ease = (t: number) => number

function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 6; i++) {
      const err = sx(t) - x
      if (Math.abs(err) < 1e-5) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= err / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 20; i++) {
      const v = sx(t)
      if (Math.abs(v - x) < 1e-5) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}

const LINEAR: Ease = (t) => t
const EASE_OUT = cubicBezier(0, 0, 0.58, 1)
const BRAKE = cubicBezier(0.24, 0.62, 0.3, 1)
const LAUNCH = cubicBezier(0.5, 0, 0.74, 0.52)
const SETTLE = cubicBezier(0.22, 1, 0.36, 1)
const DROP = cubicBezier(0.42, 0, 0.72, 1)
const SHUTTER_UP = cubicBezier(0.3, 0.85, 0.35, 1)
const SHUTTER_DOWN = cubicBezier(0.45, 0, 0.4, 1)
const HOP_RISE = cubicBezier(0.2, 0.72, 0.4, 1)
const HOP_FALL = cubicBezier(0.5, 0, 0.85, 0.6)

class Channel {
  v: number
  a: number
  b: number
  t = 1
  d = 0
  e: Ease = LINEAR
  constructor(v: number) {
    this.v = this.a = this.b = v
  }
  to(b: number, d: number, e: Ease) {
    this.a = this.v
    this.b = b
    this.d = d
    this.e = e
    this.t = d > 0 ? 0 : 1
    if (this.t === 1) this.v = b
  }
  set(v: number) {
    this.v = this.a = this.b = v
    this.t = 1
  }
  tick(dt: number) {
    if (this.t >= 1) return false
    this.t = Math.min(1, this.t + dt / this.d)
    this.v = this.a + (this.b - this.a) * this.e(this.t)
    return true
  }
}

const VAN_BODY =
  'M4 33 L4 8 Q4 3.5 9 3.5 L80 3.5 L80 11.5 L97 11.5 L107 21 L112 21 Q117 21 117 27 L117 33 Z'
const ROAD_DASHES = [8, 48, 88, 128, 168, 208, 248, 288]

function CourierWheel({ x, wheelRef }: { x: number; wheelRef: RefObject<SVGGElement | null> }) {
  return (
    <g transform={`translate(${x} 35)`}>
      <g ref={wheelRef}>
        <circle className="mv-tyre" r="7.2" />
        <circle className="mv-rim" r="4" />
        <path className="mv-spokes" d="M0 -4 L0 4 M-3.46 -2 L3.46 2 M-3.46 2 L3.46 -2" />
        <circle className="mv-tyre" r="1.4" />
      </g>
    </g>
  )
}

export default function DispatchOrderButton({
  label = 'Confirm demo order',
  doneLabel = 'Order Dispatched',
  disabled = false,
  onCheckout,
  onAnimationDone,
}: DispatchOrderButtonProps) {
  const [phase, setPhase] = useState<DispatchPhase>('idle')
  const [statusText, setStatusText] = useState('')

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `mv${uid}-${name}`

  const vanRef = useRef<SVGGElement>(null)
  const liftRef = useRef<SVGGElement>(null)
  const pitchRef = useRef<SVGGElement>(null)
  const curtainRef = useRef<SVGRectElement>(null)
  const railRef = useRef<SVGRectElement>(null)
  const wheelARef = useRef<SVGGElement>(null)
  const wheelBRef = useRef<SVGGElement>(null)
  const parcelRef = useRef<SVGGElement>(null)
  const cutRef = useRef<SVGRectElement>(null)

  const latest = useRef({ onCheckout, onAnimationDone, disabled })
  latest.current = { onCheckout, onAnimationDone, disabled }

  const engine = useRef<{ trigger: () => void } | null>(null)

  useEffect(() => {
    const vx = new Channel(OFF_LEFT)
    const shutter = new Channel(1)
    const pitch = new Channel(0)
    const bob = new Channel(0)
    const px = new Channel(ROAD_X)
    const py = new Channel(PARCEL_START_Y)
    const channels = [vx, shutter, pitch, bob, px, py]

    let state: DispatchPhase = 'idle'
    let aboard = false
    let raf = 0
    let last = 0
    let alive = true
    let timers: number[] = []
    let checkoutOutcome: 'pending' | 'ok' | 'fail' = 'pending'
    let arrivedAtLaunch = false

    const draw = () => {
      const x = vx.v
      vanRef.current?.setAttribute('transform', `translate(${x.toFixed(2)} 3.5)`)
      const spin = `rotate(${(x * WHEEL_DEG).toFixed(2)})`
      wheelARef.current?.setAttribute('transform', spin)
      wheelBRef.current?.setAttribute('transform', spin)
      liftRef.current?.setAttribute('transform', `translate(0 ${bob.v.toFixed(3)})`)
      pitchRef.current?.setAttribute(
        'transform',
        `rotate(${pitch.v.toFixed(3)} ${PITCH_OX} ${PITCH_OY})`,
      )
      const s = shutter.v
      curtainRef.current?.setAttribute(
        'transform',
        `translate(0 ${SHUTTER_TOP}) scale(1 ${s.toFixed(4)}) translate(0 ${-SHUTTER_TOP})`,
      )
      railRef.current?.setAttribute('transform', `translate(0 ${((s - 1) * BAY_H).toFixed(3)})`)
      parcelRef.current?.setAttribute(
        'transform',
        `translate(${(px.v - x).toFixed(2)} ${py.v.toFixed(2)})`,
      )
      const hidden = aboard ? Math.max(0, s * BAY_H - 8.5) : -40
      cutRef.current?.setAttribute('y', (-7 + hidden).toFixed(3))
    }

    const loop = (t: number) => {
      const dt = last ? Math.min(64, t - last) : 16.7
      last = t
      let moving = false
      for (const ch of channels) moving = ch.tick(dt) || moving
      draw()
      if (moving) raf = requestAnimationFrame(loop)
      else {
        raf = 0
        last = 0
      }
    }

    const kick = () => {
      if (!raf && alive) {
        last = 0
        raf = requestAnimationFrame(loop)
      }
    }

    const setVanClasses = (add: string[], remove: string[] = []) => {
      const el = vanRef.current
      if (!el) return
      el.classList.remove(...remove)
      el.classList.add(...add)
    }

    const clearTimers = () => {
      timers.forEach(clearTimeout)
      timers = []
    }

    const setEnginePhase = (next: DispatchPhase) => {
      state = next
      setPhase(next)
    }

    const reset = () => {
      clearTimers()
      setVanClasses([], ['is-driving', 'is-braking', 'is-launching'])
      aboard = false
      arrivedAtLaunch = false
      checkoutOutcome = 'pending'
      vx.set(OFF_LEFT)
      shutter.set(1)
      pitch.set(0)
      bob.set(0)
      px.set(ROAD_X)
      py.set(PARCEL_START_Y)
      draw()
    }

    const schedule = (ms: number, fn: () => void) => {
      timers.push(
        window.setTimeout(() => {
          if (alive) {
            fn()
            kick()
          }
        }, ms),
      )
    }

    const launchAndFinish = () => {
      schedule(0, () => pitch.to(-2, 150, EASE_OUT))
      schedule(150, () => {
        setVanClasses(['is-driving', 'is-launching'])
        vx.to(OFF_RIGHT, 720, LAUNCH)
        pitch.to(0.5, 320, SETTLE)
      })
      schedule(470, () => pitch.to(0, 260, EASE_OUT))
      schedule(890, () => {
        setVanClasses([], ['is-driving', 'is-launching'])
        setEnginePhase('done')
        setStatusText('Order confirmed and dispatched.')
        latest.current.onAnimationDone?.()
      })
    }

    const trigger = () => {
      if (state !== 'idle' || latest.current.disabled) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      reset()
      setEnginePhase('running')
      setStatusText('Placing your order…')

      // Fire real order API in parallel with the courier arrival animation.
      void latest.current
        .onCheckout()
        .then((ok) => {
          if (!alive) return
          checkoutOutcome = ok ? 'ok' : 'fail'
          if (reduced) {
            if (ok) {
              setEnginePhase('done')
              setStatusText('Order confirmed.')
              latest.current.onAnimationDone?.()
            } else {
              reset()
              setEnginePhase('idle')
              setStatusText('')
            }
            return
          }
          if (!ok) {
            reset()
            setEnginePhase('idle')
            setStatusText('Order could not be completed.')
          } else if (arrivedAtLaunch) {
            launchAndFinish()
          }
        })
        .catch(() => {
          if (!alive) return
          reset()
          setEnginePhase('idle')
          setStatusText('Order failed.')
        })

      if (reduced) return

      // Phase 1: parcel lands, van arrives, loads parcel, closes shutter.
      schedule(70, () => py.to(ROAD_Y, 280, DROP))
      schedule(240, () => {
        setVanClasses(['is-driving'])
        vx.to(PARKED, 840, BRAKE)
      })
      schedule(900, () => setVanClasses(['is-braking']))
      schedule(1080, () => pitch.to(1.7, 140, EASE_OUT))
      schedule(1240, () => {
        setVanClasses([], ['is-driving', 'is-braking'])
        pitch.to(0, 320, SETTLE)
      })
      schedule(1320, () => shutter.to(0, 280, SHUTTER_UP))
      schedule(1720, () => {
        px.to(94, 200, LINEAR)
        py.to(16.5, 200, HOP_RISE)
      })
      schedule(1920, () => {
        px.to(BAY_X, 150, LINEAR)
        py.to(FLOOR_Y, 150, HOP_FALL)
      })
      schedule(2070, () => {
        aboard = true
        bob.to(1.4, 85, EASE_OUT)
      })
      schedule(2160, () => bob.to(0, 300, SETTLE))
      schedule(2300, () => shutter.to(1, 260, SHUTTER_DOWN))

      // Phase 2: only drive off & show green tick once the real API confirmed OK.
      schedule(2600, () => {
        arrivedAtLaunch = true
        if (checkoutOutcome === 'ok') {
          launchAndFinish()
        } else if (checkoutOutcome === 'fail') {
          reset()
          setEnginePhase('idle')
        }
      })
    }

    engine.current = { trigger }
    reset()

    return () => {
      alive = false
      clearTimers()
      cancelAnimationFrame(raf)
      engine.current = null
    }
  }, [])

  const onClick = useCallback(() => engine.current?.trigger(), [])
  const isRunning = phase === 'running'
  const isDisabled = disabled && phase === 'idle'

  return (
    <div className="mv-dispatch" data-phase={phase}>
      <button
        type="button"
        className="mv-dispatch-btn"
        disabled={isDisabled}
        aria-busy={isRunning || undefined}
        aria-label={isRunning ? 'Dispatching order' : undefined}
        onClick={onClick}
      >
        <span className="mv-scene" aria-hidden="true">
          <svg viewBox="0 0 332 58" preserveAspectRatio="xMidYMid slice" focusable="false">
            <defs>
              <clipPath id={id('body')} clipPathUnits="userSpaceOnUse">
                <path d={VAN_BODY} />
              </clipPath>
              <pattern id={id('slats')} width="4" height="3.2" patternUnits="userSpaceOnUse">
                <rect className="mv-slat" width="4" height="3.2" />
                <rect className="mv-slat-line" width="4" height="1" y="2.2" />
              </pattern>
              <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
                <stop className="mv-beam-near" offset="0" />
                <stop className="mv-beam-far" offset="1" />
              </linearGradient>
              <radialGradient id={id('pool')} cx=".5" cy="1" r=".72">
                <stop className="mv-pool-near" offset="0" />
                <stop className="mv-pool-far" offset="1" />
              </radialGradient>
              <clipPath id={id('cut')} clipPathUnits="userSpaceOnUse">
                <rect ref={cutRef} x="-20" y="-47" width="40" height="60" />
              </clipPath>
            </defs>

            <g>
              <ellipse cx="132" cy="45.5" rx="88" ry="14" fill={`url(#${id('pool')})`} />
              <line className="mv-road-edge" x1="-20" y1="45.5" x2="352" y2="45.5" />
              <g className="mv-road-ticks">
                {ROAD_DASHES.map((x) => (
                  <line key={x} x1={x} y1="51" x2={x + 18} y2="51" />
                ))}
              </g>
            </g>

            <g ref={vanRef} className="mv-van" transform={`translate(${OFF_LEFT} 3.5)`}>
              <g className="mv-speed">
                <line x1="-24" y1="11" x2="-6" y2="11" />
                <line x1="-30" y1="20" x2="-8" y2="20" />
                <line x1="-22" y1="29" x2="-5" y2="29" />
              </g>
              <g className="mv-dust">
                <circle cx="10" cy="39" r="3.2" />
                <circle cx="1" cy="36" r="2.4" />
                <circle cx="-6" cy="40" r="1.9" />
              </g>

              <g ref={liftRef}>
                <g ref={pitchRef}>
                  <path className="mv-shell" d={VAN_BODY} />
                  <g clipPath={`url(#${id('body')})`}>
                    <rect className="mv-stripe" x="0" y="25.5" width="122" height="3.8" />
                    <rect className="mv-shade" x="0" y="29.3" width="122" height="4" />
                    <rect className="mv-roof" x="0" y="3.5" width="82" height="2.4" />
                  </g>

                  <rect className="mv-bay" x="30" y="7.5" width="32" height="23" rx="1.2" />
                  <rect className="mv-bay-floor" x="30" y="29.2" width="32" height="1.3" />
                  <rect
                    ref={curtainRef}
                    x="30"
                    y="7.5"
                    width="32"
                    height="23"
                    fill={`url(#${id('slats')})`}
                  />
                  <rect
                    ref={railRef}
                    className="mv-rail"
                    x="29.4"
                    y="28.6"
                    width="33.2"
                    height="2.1"
                    rx="1"
                  />
                  <rect
                    className="mv-bay-frame"
                    x="29.4"
                    y="7"
                    width="33.2"
                    height="24.2"
                    rx="1.5"
                  />

                  <path className="mv-glass" d="M82.5 13.5 L89.4 13.5 L89.4 20 L82.5 20 Z" />
                  <path className="mv-glass" d="M91 13.5 L96 13.5 L103.6 20 L91 20 Z" />
                  <line className="mv-seam" x1="80.8" y1="12" x2="80.8" y2="32" />
                  <line className="mv-handle" x1="83.6" y1="23.5" x2="87.4" y2="23.5" />
                  <path className="mv-mirror" d="M96.6 12 L100.4 9.8" />

                  <text className="mv-mark" x="7.5" y="18.6">
                    MONO
                  </text>

                  <rect className="mv-lamp mv-lamp--tail" x="4.4" y="23" width="2.6" height="4.2" rx="1.2" />
                  <rect className="mv-lamp mv-lamp--head" x="113.6" y="22.8" width="3.4" height="3.5" rx="1.4" />
                  <path
                    className="mv-beam"
                    d="M116 23 L155 15 L155 33 L116 28 Z"
                    fill={`url(#${id('beam')})`}
                  />
                </g>
              </g>

              <CourierWheel x={22} wheelRef={wheelARef} />
              <CourierWheel x={99} wheelRef={wheelBRef} />

              <g ref={parcelRef} transform={`translate(${ROAD_X - OFF_LEFT} ${PARCEL_START_Y})`}>
                <g clipPath={`url(#${id('cut')})`}>
                  <rect className="mv-parcel-box" x="-7" y="-7" width="14" height="14" rx="1.5" />
                  <path className="mv-parcel-tape" d="M-7 -1.2 L7 -1.2 M1 -7 L1 7" />
                  <rect className="mv-parcel-label" x="-5" y="-5.4" width="4.8" height="3.2" rx=".7" />
                </g>
              </g>
            </g>
          </svg>
        </span>

        <span className="mv-labels">
          <span className="mv-label mv-label--go">
            <span>{label}</span>
            <ArrowRight size={16} />
          </span>
          <span className="mv-label mv-label--done">
            <svg className="mv-tick" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.6 12.7 L9.6 17.6 L19.4 7.2" pathLength={1} />
            </svg>
            <span>{doneLabel}</span>
          </span>
        </span>
      </button>
      <p className="mv-sr" role="status" aria-live="polite">
        {statusText}
      </p>
    </div>
  )
}
