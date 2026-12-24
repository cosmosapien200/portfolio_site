export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }

export const $ = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => root.querySelector<T>(sel)!

const names = ['bg', 'plate', 'text', 'muted', 'rule', 'wire', 'blue', 'brass'] as const
export type Palette = Record<(typeof names)[number], string>
let cached: Palette | undefined

// Canvas cannot read light-dark() variables, so resolve them through a real element.
export function palette(): Palette {
  if (cached) return cached
  const probe = document.body.appendChild(document.createElement('i'))
  const out = {} as Palette
  for (const n of names) {
    probe.style.color = `var(--${n})`
    out[n] = getComputedStyle(probe).color
  }
  probe.remove()
  return (cached = out)
}
const themeListeners = new Set<() => void>()
const themeChanged = () => { cached = undefined; themeListeners.forEach((f) => f()) }
addEventListener('themechange', themeChanged)
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged)

// Keeps a canvas sharp at any size and calls draw with CSS-pixel dimensions.
export function surface(canvas: HTMLCanvasElement, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = canvas.getContext('2d')!
  let w = 0, h = 0
  const paint = () => {
    if (!w || !h) return
    const d = canvas.width / w
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, w, h)
    draw(c, w, h)
  }
  new ResizeObserver(() => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    const d = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
    paint()
  }).observe(canvas)
  themeListeners.add(paint)
  return paint
}

// Runs step on every frame while the element is on screen and motion is allowed.
// always: run even with reduced motion. Only for slow movement that has its own pause button.
export function loop(el: Element, step: (dt: number) => void, always = false) {
  let raf = 0, last = 0, seen = false
  const tick = (now: number) => {
    step(Math.min((now - last) / 1000, 0.1))
    last = now
    raf = requestAnimationFrame(tick)
  }
  const sync = () => {
    cancelAnimationFrame(raf)
    if (seen && (always || !reduced.matches)) { last = performance.now(); raf = requestAnimationFrame(tick) }
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync() }).observe(el)
  reduced.addEventListener('change', sync)
}
