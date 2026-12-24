import { $, surface } from '../lib'
import { altaz, sidereal } from '../sky'
import data from '../../data/stars.json'

type Star = [ra: number, dec: number, mag: number, type: string, name?: string]
const stars = data as unknown as Star[]
const tint: Record<string, string> = { O: '#a9c4ff', B: '#b8ceff', A: '#dbe5ff', F: '#fbf8ff', G: '#fff1d6', K: '#ffd3a1', M: '#ffb380' }

export default (root: HTMLElement) => {
  const canvas = $<HTMLCanvasElement>(root, 'canvas'), status = $(root, '[role=status]')
  const city = $<HTMLSelectElement>(root, 'select'), hours = $<HTMLInputElement>(root, 'input'), when = $(root, '[data-when]')
  let up: { x: number; y: number; s: Star }[] = []
  let picked: Star | null = null

  const draw = surface(canvas, (c, w, h) => {
    const [lat, lon] = city.value.split(',').map(Number)
    const lst = sidereal(new Date(Date.now() + Number(hours.value) * 3600e3), lon)
    const r = Math.min(w, h) / 2 - 16, cx = w / 2, cy = h / 2
    c.fillStyle = '#0b1230'
    c.beginPath(); c.arc(cx, cy, r + 2, 0, 7); c.fill()
    up = []
    for (const s of stars) {
      const { alt, az } = altaz(s[0], s[1], lat, lst)
      if (alt <= 0) continue
      // Looking up: north at the top, east on the left.
      const d = ((90 - alt) / 90) * r, a = (az * Math.PI) / 180
      const x = cx - Math.sin(a) * d, y = cy - Math.cos(a) * d
      up.push({ x, y, s })
      c.fillStyle = tint[s[3]] ?? '#fff'
      c.globalAlpha = Math.min(1, 1.15 - s[2] * 0.14)
      c.beginPath(); c.arc(x, y, Math.max(0.6, 3.1 - s[2] * 0.52), 0, 7); c.fill()
    }
    c.globalAlpha = 1
    c.font = "500 13px 'Archivo Variable', sans-serif"
    const placed: [number, number][] = []
    const names = up.filter((u) => u.s[4]).slice(0, 14)
    const mine = up.find((u) => u.s === picked)
    for (const u of mine ? [mine, ...names] : names) {
      if (placed.some(([x, y]) => Math.abs(x - u.x) < 78 && Math.abs(y - u.y) < 17)) continue
      placed.push([u.x, u.y])
      const right = u.x > cx + r * 0.45
      c.textAlign = right ? 'right' : 'left'
      c.fillStyle = u === mine ? '#ffd879' : '#c3cdea'
      c.fillText(u.s[4]!, u.x + (right ? -8 : 8), u.y + 4)
    }
    c.textAlign = 'center'
    c.fillStyle = getComputedStyle(root).color
    c.font = "700 13px 'Archivo Variable', sans-serif"
    c.fillText('N', cx, 10); c.fillText('S', cx, h - 1); c.fillText('E', 6, cy + 4); c.fillText('W', w - 7, cy + 4)
  })
  const refresh = () => {
    draw()
    const h = Number(hours.value)
    when.textContent = h === 0 ? 'Right now' : `${Math.abs(h)} ${Math.abs(h) === 1 ? 'hour' : 'hours'} ${h > 0 ? 'from now' : 'ago'}`
    hours.setAttribute('aria-valuetext', when.textContent)
    const top = up.find((u) => u.s[4])
    const place = city.selectedOptions[0].text
    status.textContent = `${up.length} bright stars are above ${place}${h ? '' : ', even if the sun hides them'}. The brightest is ${top?.s[4] ?? 'unnamed'}.`
  }
  city.addEventListener('change', refresh)
  hours.addEventListener('input', refresh)
  canvas.addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top
    const near = up.filter((u) => u.s[4]).map((u) => ({ u, d: Math.hypot(u.x - x, u.y - y) })).sort((p, q) => p.d - q.d)[0]
    const s = near && near.d < 22 ? near.u.s : null
    if (s !== picked) { picked = s; draw() }
  })
  new ResizeObserver(refresh).observe(canvas)
  setInterval(() => { if (Number(hours.value) === 0 && !document.hidden) refresh() }, 60000)
}
