import { $, palette, reduced, surface } from '../lib'

type P = [number, number, number]
const TAU = Math.PI * 2
// A mug: the handle makes the rotation easy to read.
const quads: { v: P[]; kind: 'body' | 'inside' | 'handle'; out?: P }[] = []
const N = 36
for (let i = 0; i < N; i++) {
  const a = (i / N) * TAU, b = ((i + 1) / N) * TAU
  const ring = (r: number, y: number, t: number): P => [Math.cos(t) * r, y, Math.sin(t) * r]
  const mid = (a + b) / 2, out: P = [Math.cos(mid), 0, Math.sin(mid)]
  const profile: [number, number][] = [[0.5, 0], [0.56, 0.08], [0.58, 0.6], [0.6, 1.2]]
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, y0] = profile[k], [r1, y1] = profile[k + 1]
    quads.push({ kind: 'body', out, v: [ring(r0, y0, a), ring(r1, y1, a), ring(r1, y1, b), ring(r0, y0, b)] })
  }
  quads.push({ kind: 'inside', out: [-out[0], 0, -out[2]], v: [ring(0.53, 1.2, b), ring(0.5, 0.35, b), ring(0.5, 0.35, a), ring(0.53, 1.2, a)] })
  quads.push({ kind: 'body', v: [ring(0.6, 1.2, a), ring(0.53, 1.2, a), ring(0.53, 1.2, b), ring(0.6, 1.2, b)] })
}
for (let i = 0; i < 12; i++) {
  const at = (u: number, w: number): P => {
    const t = -Math.PI / 2 + (u / 12) * Math.PI, q = (w / 6) * TAU
    const r = 0.36 + Math.cos(q) * 0.075
    return [0.6 + Math.cos(t) * r, 0.65 + Math.sin(t) * r, Math.sin(q) * 0.085]
  }
  for (let w = 0; w < 6; w++) quads.push({ kind: 'handle', v: [at(i, w), at(i + 1, w), at(i + 1, w + 1), at(i, w + 1)] })
}

export default (root: HTMLElement) => {
  const canvas = $<HTMLCanvasElement>(root, 'canvas'), btn = $<HTMLButtonElement>(root, 'button')
  const range = $<HTMLInputElement>(root, 'input'), count = $(root, '[data-count]'), log = $(root, '.log')
  let step = 0, shots = 0, angle = 0, flash = 0, timer = 0, running = false

  const draw = surface(canvas, (c, w, h) => {
    const p = palette()
    const s = Math.min(h * 0.44, w * 0.3), cx = w / 2, cy = h * 0.76, tilt = 0.42
    const st = Math.sin(tilt), ct = Math.cos(tilt)
    const rot = ([x, y, z]: P): P => {
      const X = x * Math.cos(angle) - z * Math.sin(angle), Z = x * Math.sin(angle) + z * Math.cos(angle)
      return [X, y * ct - Z * st, Z * ct + y * st]
    }
    const put = ([x, y]: P): [number, number] => [cx + x * s, cy - y * s]
    // Turntable, with one mark per photo.
    c.beginPath(); c.ellipse(cx, cy + 9, s * 1.17, s * 1.17 * st, 0, 0, TAU); c.fillStyle = p.muted; c.fill()
    c.beginPath(); c.ellipse(cx, cy, s * 1.17, s * 1.17 * st, 0, 0, TAU); c.fillStyle = p.text; c.fill()
    for (let i = 0; i < 72; i++) {
      const a = Math.PI / 2 - (i / 72) * TAU
      const at = (r: number) => put(rot([Math.cos(a) * r, 0, Math.sin(a) * r]))
      c.beginPath(); c.moveTo(...at(1.0)); c.lineTo(...at(i < shots ? 1.13 : 1.06))
      c.strokeStyle = i < shots ? p.brass : p.muted
      c.lineWidth = i < shots ? 3 : 1.5
      c.stroke()
    }
    // The mug: skip faces that point away, paint the rest back to front.
    const faces = quads.filter((q) => !q.out || rot(q.out)[2] > -0.02).map((q) => {
      const v = q.v.map(rot)
      const [a, b, d] = [v[0], v[1], v[3]]
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
      const n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]
      const len = Math.hypot(n[0], n[1], n[2]) || 1
      return { v, kind: q.kind, z: (v[0][2] + v[1][2] + v[2][2] + v[3][2]) / 4, n: n.map((k) => k / len) }
    }).sort((a, b) => a.z - b.z)
    for (const f of faces) {
      const side = f.n[2] < 0 ? -1 : 1
      const light = Math.max(0, (f.n[0] * -0.5 + f.n[1] * 0.55 + f.n[2] * 0.65) * side)
      const k = (f.kind === 'inside' ? 0.5 : 0.62) + light * 0.45 + flash * 0.25
      c.beginPath(); f.v.forEach((v) => c.lineTo(...put(v))); c.closePath()
      c.fillStyle = c.strokeStyle = `rgb(${Math.min(255, 224 * k)},${Math.min(255, 66 * k + flash * 60)},${Math.min(255, 50 * k + flash * 60)})`
      c.lineWidth = 0.7
      c.fill(); c.stroke()
    }
    if (flash > 0.02) { c.globalAlpha = flash * 0.28; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.globalAlpha = 1 }
  })
  const say = (s: string) => {
    const el = document.createElement('p')
    el.textContent = s
    log.append(el)
    while (log.children.length > 4) log.firstElementChild!.remove()
  }
  const show = () => {
    range.value = String(step)
    range.setAttribute('aria-valuetext', `${step * 5} degrees`)
    count.textContent = `${shots} of 72 photos`
  }
  // Ease each 5 degree step instead of jumping.
  let raf = 0
  const settle = () => {
    const goal = (step * 5 * Math.PI) / 180
    angle = reduced.matches || Math.abs(goal - angle) < 0.002 ? goal : angle + (goal - angle) * 0.35
    flash = reduced.matches ? 0 : flash * 0.8
    draw()
    raf = angle !== goal || flash > 0.02 ? requestAnimationFrame(settle) : 0
  }
  const move = () => { if (!raf) settle() }
  const stop = (label: string) => { running = false; clearTimeout(timer); btn.textContent = label }
  const next = () => {
    if (shots >= 72) { say('table → END'); stop('Scan again'); count.textContent = '72 photos, ready for photogrammetry'; return }
    step = shots + 1
    shots++
    // One soft flash every sixth photo: flashing at every shot would be too fast to be safe.
    if (shots % 6 === 1) flash = 0.7
    if (shots % 2) say('table → SHOOT'); else say('app → NEXT')
    show(); move()
    timer = window.setTimeout(next, 125)
  }
  btn.addEventListener('click', () => {
    if (running) { say('app → STOP'); return stop('Resume scan') }
    if (shots >= 72) { shots = step = 0; angle = 0 }
    if (shots === 0) say('app → START')
    running = true
    btn.textContent = 'Stop'
    next()
  })
  range.addEventListener('input', () => { if (running) stop('Resume scan'); step = Number(range.value); show(); count.textContent = `${step * 5}° of 360°`; move() })
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && running) stop('Resume scan') }).observe(root)
}
