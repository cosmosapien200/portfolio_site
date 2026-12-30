// Lights the hall once, here, so visitors' machines never have to.
// A small path tracer: `bun run bake`, or `bun tools/bake.ts 64` for a quick, noisy look.
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { isMainThread } from 'node:worker_threads'
import { faces, SIZE, RANGE, type Face } from '../src/exhibition/atlas'
import { H, NORTH, albedo, boxes, dome, domeCorners, place, rooflights, stations, type V3 } from '../src/data/hall'

type Mode = 'day' | 'night'
const SPP = Number(process.argv[2]) || 96
const BOUNCES = 4
const CH = 7 // bounced rgb, valid, direct rgb
const all = faces()

// --- scene ---
const N = boxes.length
const B = new Float64Array(N * 6)
boxes.forEach((b, i) => B.set([...b.min, ...b.max], i * 6))
const sorted = [...Array(N).keys()]
// Group boxes that sit near each other, so most rays can skip most of them.
sorted.sort((a, b) => Math.floor(B[a * 6 + 1] / 4.79) - Math.floor(B[b * 6 + 1] / 4.79) || B[a * 6] - B[b * 6] || B[a * 6 + 2] - B[b * 6 + 2])
const G = 6
const groups = Array.from({ length: Math.ceil(N / G) }, (_, g) => {
  const ids = sorted.slice(g * G, g * G + G)
  const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
  for (const i of ids) for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], B[i * 6 + k]); m[k + 3] = Math.max(m[k + 3], B[i * 6 + 3 + k]) }
  return { ids, m }
})
const slab = (m: ArrayLike<number>, o: number, p: V3, ix: number, iy: number, iz: number, best: number) => {
  let a = (m[o] - p[0]) * ix, b = (m[o + 3] - p[0]) * ix
  let lo = a < b ? a : b, hi = a < b ? b : a
  a = (m[o + 1] - p[1]) * iy; b = (m[o + 4] - p[1]) * iy
  if (a < b) { if (a > lo) lo = a; if (b < hi) hi = b } else { if (b > lo) lo = b; if (a < hi) hi = a }
  a = (m[o + 2] - p[2]) * iz; b = (m[o + 5] - p[2]) * iz
  if (a < b) { if (a > lo) lo = a; if (b < hi) hi = b } else { if (b > lo) lo = b; if (a < hi) hi = a }
  return hi >= lo && hi > 1e-5 && lo < best ? lo : -1
}
const hit = { t: 0, n: [0, 0, 0] as V3, a: [0, 0, 0] as V3 }
/** Nearest surface along a ray. With `any`, stops at the first one closer than max. */
function trace(p: V3, d: V3, max: number, any: boolean): boolean {
  const ix = 1 / (d[0] || 1e-12), iy = 1 / (d[1] || 1e-12), iz = 1 / (d[2] || 1e-12)
  let best = max, id = -1
  for (const g of groups) {
    if (slab(g.m, 0, p, ix, iy, iz, best) === -1 && !(p[0] > g.m[0] && p[0] < g.m[3] && p[1] > g.m[1] && p[1] < g.m[4] && p[2] > g.m[2] && p[2] < g.m[5])) continue
    for (const i of g.ids) {
      const t = slab(B, i * 6, p, ix, iy, iz, best)
      if (t > 1e-5) { best = t; id = i; if (any) return true }
    }
  }
  let wall = -1
  if (p[2] + d[2] * Math.min(best, 40) < NORTH) {
    for (let i = 0; i < dome.sides - 1; i++) {
      const [ax, az] = domeCorners[i], [bx, bz] = domeCorners[i + 1]
      const ex = bx - ax, ez = bz - az, det = d[0] * ez - d[2] * ex
      if (Math.abs(det) < 1e-9) continue
      const t = ((ax - p[0]) * ez - (az - p[2]) * ex) / det, s = ((ax - p[0]) * d[2] - (az - p[2]) * d[0]) / det
      if (t > 1e-4 && t < best && s >= 0 && s <= 1) { best = t; wall = i; if (any) return true }
    }
    const t = -p[1] * iy
    if (t > 1e-4 && t < best && p[2] + d[2] * t < NORTH - 0.3) { if (any) return true; best = t; wall = 99 }
  }
  if (id < 0 && wall < 0) return false
  hit.t = best
  if (wall >= 0) {
    hit.a = albedo.dome
    if (wall === 99) hit.n = [0, 1, 0]
    else {
      const [ax, az] = domeCorners[wall], [bx, bz] = domeCorners[wall + 1], l = Math.hypot(bx - ax, bz - az)
      hit.n = [-(bz - az) / l, 0, (bx - ax) / l]
      if (hit.n[0] * d[0] + hit.n[2] * d[2] > 0) hit.n = [-hit.n[0], 0, -hit.n[2]]
    }
    return true
  }
  const q = [p[0] + d[0] * best, p[1] + d[1] * best, p[2] + d[2] * best]
  let axis = 0, near = 1e9
  for (let k = 0; k < 6; k++) { const e = Math.abs(q[k % 3] - B[id * 6 + k]); if (e < near) { near = e; axis = k } }
  hit.n = [0, 0, 0]
  hit.n[axis % 3] = axis < 3 ? -1 : 1
  hit.a = albedo[boxes[id].mat]
  return true
}

// --- lights ---
interface Lamp { kind: 'area' | 'spot'; p: V3; u: V3; v: V3; n: V3; c: V3; cone: number }
const lamps: Record<Mode, Lamp[]> = { day: [], night: [] }
for (const r of rooflights) {
  const mid = r.x0 < 0 && r.x1 > 0
  const sky = (c: V3): Lamp => ({ kind: 'area', p: [r.x0, H + 0.52, r.z0], u: [r.x1 - r.x0, 0, 0], v: [0, 0, r.z1 - r.z0], n: [0, -1, 0], c, cone: 0 })
  lamps.day.push(sky(mid ? [1.5, 1.62, 1.75] : [2.1, 2.25, 2.4]))
  lamps.night.push(sky([0.1, 0.14, 0.23]))
}
const local = (s: (typeof stations)[number], x: number, y: number, z: number): V3 => { const [a, b] = place(s, x, z); return [a, y, b] }
const spot = (id: string, from: V3, to: V3, power: number, cone: number, c: V3 = [1, 0.82, 0.6]) => {
  const s = stations.find((q) => q.id === id)!
  const p = local(s, ...from), t = local(s, ...to)
  const d: V3 = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], l = Math.hypot(...d)
  lamps.night.push({ kind: 'spot', p, u: [0, 0, 0], v: [0, 0, 0], n: [d[0] / l, d[1] / l, d[2] / l], c: [c[0] * power * 4.2, c[1] * power * 4.2, c[2] * power * 4.2], cone: Math.cos(cone) })
}
const screen = (id: string, x: number, y: number, z: number, w: number, h: number, c: V3) => {
  const s = stations.find((q) => q.id === id)!
  const p = local(s, x - w / 2, y - h / 2, z), q = local(s, x + w / 2, y - h / 2, z), f = local(s, x, y, z + 1), m = local(s, x, y, z)
  lamps.night.push({ kind: 'area', p, u: [q[0] - p[0], 0, q[2] - p[2]], v: [0, h, 0], n: [f[0] - m[0], 0, f[2] - m[2]], c, cone: 0 })
}
spot('pcgkolect', [-1.4, 4.5, 2.4], [-1.2, 0.8, 0], 6, 0.5); spot('pcgkolect', [1.6, 4.5, 2.4], [1.2, 0.8, 0], 6, 0.5); spot('pcgkolect', [4.3, 4.5, 0.6], [4.3, 2.3, -3.4], 5, 0.44)
spot('beattag', [0.6, 4.5, 3], [0.6, 1.9, -1.3], 9, 0.7); spot('beattag', [-3.1, 4.5, 2.2], [-3.1, 1.9, -1.4], 5, 0.42)
spot('weberrand', [2.4, 4.5, 2.2], [2.4, 0.9, -0.4], 5.5, 0.44); spot('weberrand', [3.4, 4.5, 1.2], [3.4, 2.3, -2.2], 3.4, 0.5)
spot('scanforge', [0.5, 4.5, 2], [0, 0.9, 0], 8, 0.34); spot('scanforge', [-3.2, 4.5, 0.6], [-3.2, 2, -3.4], 5, 0.42)
spot('stegochat', [0, 4.5, 2], [0, 1.8, -1], 7, 0.5); spot('stegochat', [3.1, 4.5, 2.2], [3.1, 1.8, -1], 4.2, 0.42)
spot('quickdisplay', [-3.8, 4.5, 1.4], [-3.8, 1.9, -2.4], 5, 0.42)
screen('pcgkolect', 0, 2.35, -3.3, 5.2, 1.9, [0.5, 0.62, 0.58])
screen('weberrand', -1, 2.1, -2.1, 4.2, 2.36, [0.5, 0.68, 1.05])
screen('quickdisplay', 0, 1.4, 0.45, 4.6, 1.15, [2.2, 0.2, 0.1])
const sunDir = ((): V3 => { const d: V3 = [0.46, 1, 0.3], l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l] })()
const SUN: V3 = [2.5, 2.2, 1.75]

const direct = (mode: Mode, p: V3, n: V3, every: boolean, out: V3) => {
  const L = lamps[mode]
  const from = every ? 0 : Math.floor(Math.random() * L.length), to = every ? L.length : from + 1, scale = every ? 1 : L.length
  const o: V3 = [p[0] + n[0] * 1e-3, p[1] + n[1] * 1e-3, p[2] + n[2] * 1e-3]
  for (let i = from; i < to; i++) {
    const l = L[i], a = Math.random(), b = Math.random()
    const q: V3 = l.kind === 'area'
      ? [l.p[0] + l.u[0] * a + l.v[0] * b, l.p[1] + l.v[1] * b, l.p[2] + l.u[2] * a + l.v[2] * b]
      : [l.p[0] + (a - 0.5) * 0.12, l.p[1], l.p[2] + (b - 0.5) * 0.12]
    const d: V3 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], r = Math.hypot(...d)
    d[0] /= r; d[1] /= r; d[2] /= r
    const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
    const back = -(d[0] * l.n[0] + d[1] * l.n[1] + d[2] * l.n[2])
    if (c <= 0 || back <= 0) continue
    let w: number
    if (l.kind === 'area') w = (c * back * Math.hypot(...l.u) * Math.hypot(...l.v)) / (Math.PI * Math.max(r * r, 0.05))
    else {
      const e = (back - l.cone) / (1 - l.cone)
      if (e <= 0) continue
      const s = Math.min(1, e * 1.7)
      w = (c * s * s * (3 - 2 * s)) / (r * r)
    }
    if (w * scale < 1e-5 || trace(o, d, r - 2e-3, true)) continue
    for (let k = 0; k < 3; k++) out[k] += l.c[k] * w * scale
  }
  if (mode === 'day') {
    const j = () => (Math.random() - 0.5) * 0.022
    const d: V3 = [sunDir[0] + j(), sunDir[1], sunDir[2] + j()]
    const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
    const t = (H + 0.51 - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t
    if (c > 0 && t > 0 && rooflights.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) && !trace(o, d, t, true))
      for (let k = 0; k < 3; k++) out[k] += SUN[k] * c
  }
}
const inside = (p: V3) => { for (let i = 0; i < N; i++) { const o = i * 6; if (p[0] > B[o] && p[1] > B[o + 1] && p[2] > B[o + 2] && p[0] < B[o + 3] && p[1] < B[o + 4] && p[2] < B[o + 5]) return true } return false }

/** Light straight from the lamps goes in `first`, light that bounced goes in the result. */
function light(mode: Mode, p0: V3, n0: V3, first: V3): V3 {
  const out: V3 = [0, 0, 0]
  direct(mode, p0, n0, true, first)
  let p = p0, n = n0
  const thr: V3 = [1, 1, 1]
  for (let b = 0; b < BOUNCES; b++) {
    // Cosine-weighted bounce.
    const z = 1 - 2 * Math.random(), a = Math.random() * 6.2831853, r = Math.sqrt(1 - z * z)
    const d: V3 = [n[0] + r * Math.cos(a) * 0.9999, n[1] + z * 0.9999, n[2] + r * Math.sin(a) * 0.9999], l = Math.hypot(...d)
    d[0] /= l; d[1] /= l; d[2] /= l
    if (!trace([p[0] + n[0] * 1e-3, p[1] + n[1] * 1e-3, p[2] + n[2] * 1e-3], d, 1e6, false)) break
    p = [p[0] + n[0] * 1e-3 + d[0] * hit.t, p[1] + n[1] * 1e-3 + d[1] * hit.t, p[2] + n[2] * 1e-3 + d[2] * hit.t]
    n = hit.n
    for (let k = 0; k < 3; k++) thr[k] *= hit.a[k]
    const e: V3 = [0, 0, 0]
    direct(mode, p, n, false, e)
    for (let k = 0; k < 3; k++) out[k] += Math.min(thr[k] * e[k], 6)
  }
  return out
}

function bakeFace(f: Face, mode: Mode, y0: number, y1: number): Float32Array {
  const out = new Float32Array(f.w * (y1 - y0) * CH)
  for (let y = y0; y < y1; y++) for (let x = 0; x < f.w; x++) {
    const at = ((y - y0) * f.w + x) * CH
    const c: V3 = [f.o[0], f.o[1], f.o[2]]
    const put = (s: number, t: number): V3 => [c[0] + f.u[0] * s + f.v[0] * t, c[1] + f.u[1] * s + f.v[1] * t, c[2] + f.u[2] * s + f.v[2] * t]
    const sum = [0, 0, 0], first: V3 = [0, 0, 0]
    let ok = 0
    for (let s = 0; s < SPP; s++) {
      const p = put(Math.min(0.9999, Math.max(0.0001, (x + Math.random()) / f.w)), Math.min(0.9999, Math.max(0.0001, (y + Math.random()) / f.h)))
      if (inside([p[0] + f.n[0] * 2e-3, p[1] + f.n[1] * 2e-3, p[2] + f.n[2] * 2e-3])) { if (s > 24 && !ok) break; continue }
      const e = light(mode, p, f.n, first)
      ok++
      sum[0] += e[0]; sum[1] += e[1]; sum[2] += e[2]
    }
    if (ok) out.set([sum[0] / ok, sum[1] / ok, sum[2] / ok, 1, first[0] / ok, first[1] / ok, first[2] / ok], at)
  }
  return out
}

// --- work sharing ---
if (!isMainThread) {
  self.onmessage = ({ data }) => {
    const { face, mode, y0, y1 } = data
    const px = bakeFace(all[face], mode, y0, y1)
    ;(postMessage as (m: unknown, t: unknown[]) => void)({ ...data, px }, [px.buffer])
  }
} else {
  const jobs = (['day', 'night'] as Mode[]).flatMap((mode) => all.flatMap((f, face) => {
    const rows = Math.max(1, Math.floor(1500 / f.w)), out = []
    for (let y0 = 0; y0 < f.h; y0 += rows) out.push({ face, mode, y0, y1: Math.min(f.h, y0 + rows) })
    return out
  }))
  const maps = { day: new Float32Array(SIZE * SIZE * CH), night: new Float32Array(SIZE * SIZE * CH) }
  const total = jobs.length, began = Date.now()
  let next = 0, done = 0
  await new Promise<void>((finish) => {
    for (let i = 0; i < Math.max(1, navigator.hardwareConcurrency - 2); i++) {
      const w = new Worker(import.meta.url, { argv: [String(SPP)] } as WorkerOptions)
      const feed = () => (next < total ? w.postMessage(jobs[next++]) : w.terminate())
      w.onmessage = ({ data: { face, mode, y0, y1, px } }) => {
        const f = all[face]
        for (let y = y0; y < y1; y++) maps[mode as Mode].set(px.subarray((y - y0) * f.w * CH, (y - y0 + 1) * f.w * CH), ((f.py + y) * SIZE + f.px) * CH)
        if (++done % 400 === 0) console.log(`${Math.round((done / total) * 100)}%`)
        if (done === total) finish()
        feed()
      }
      feed()
    }
  })
  for (const mode of ['day', 'night'] as Mode[]) {
    const m = maps[mode], out = Buffer.alloc(SIZE * SIZE * 3)
    for (const f of all) {
      const get = (x: number, y: number) => ((f.py + y) * SIZE + f.px + x) * CH
      // Texels buried in another box take their neighbours' value, so no dark seams.
      for (let pass = 0; pass < 8; pass++) {
        const fix: [number, number[]][] = []
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (!m[get(x, y) + 3]) {
          const s = new Array(CH).fill(0); let k = 0
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const u = x + dx, v = y + dy
            if (u < 0 || v < 0 || u >= f.w || v >= f.h || !m[get(u, v) + 3]) continue
            for (let c = 0; c < CH; c++) s[c] += m[get(u, v) + c]
            k++
          }
          if (k) fix.push([get(x, y), s.map((v) => v / k)])
        }
        for (const [i, v] of fix) m.set(v, i)
      }
      // Bounced light changes slowly across a surface, so it can be smoothed hard. Direct light keeps its edges.
      const blur = (ch: number, radius: number, sigma: number, edge: number) => {
        const out = new Float32Array(f.w * f.h * 3)
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
          const o = get(x, y), here = m[o + ch] + m[o + ch + 1] + m[o + ch + 2]
          const s = [0, 0, 0]; let w = 0
          for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
            const u = x + dx, v = y + dy
            if (u < 0 || v < 0 || u >= f.w || v >= f.h) continue
            const q = get(u, v)
            if (!m[q + 3]) continue
            const e = edge ? (m[q + ch] + m[q + ch + 1] + m[q + ch + 2] - here) / (0.01 + here * edge) : 0
            const g = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma) - e * e)
            for (let c = 0; c < 3; c++) s[c] += m[q + ch + c] * g
            w += g
          }
          if (w) out.set([s[0] / w, s[1] / w, s[2] / w], (y * f.w + x) * 3)
        }
        return out
      }
      const soft = blur(0, 11, 5, 0), sharp1 = f.mat === 'frame' ? blur(4, 12, 8, 0) : blur(4, 4, 2, 0.4)
      for (let y = -2; y < f.h + 2; y++) for (let x = -2; x < f.w + 2; x++) {
        const i = (Math.min(f.h - 1, Math.max(0, y)) * f.w + Math.min(f.w - 1, Math.max(0, x))) * 3
        const o = ((f.py + y) * SIZE + f.px + x) * 3
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.sqrt(Math.min(1, (soft[i + c] + sharp1[i + c]) / RANGE)) * 255 + Math.random())
      }
    }
    const to = fileURLToPath(new URL(`../src/exhibition/light-${mode}.webp`, import.meta.url))
    const { size } = await sharp(out, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 99, smartSubsample: true }).toFile(to)
    console.log(`${mode}: ${Math.round(size / 1024)} KB`)
  }
  console.log(`${SPP} samples in ${Math.round((Date.now() - began) / 1000)} s`)
  process.exit(0)
}
