// Where a visitor can stand, and how to walk from one place to another without hitting anything.
import { NORTH, SOUTH, X, boxes, dome } from '../data/hall'

export type P2 = [number, number]
const R = 0.38
const solids = boxes.filter((b) => b.solid && b.min[1] < 1.5 && b.max[1] > 0.2).map((b) => [b.min[0] - R, b.min[2] - R, b.max[0] + R, b.max[2] + R])
const apothem = dome.r * Math.cos(Math.PI / dome.sides) - R

export function free(x: number, z: number) {
  if (z > SOUTH - R || Math.abs(x) > X - R) return false
  if (z < NORTH - 0.3) {
    if (z > NORTH - 0.8 && Math.abs(x) < 2 - R) return true
    for (let i = 0; i < dome.sides; i++) {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / dome.sides
      if ((x - dome.x) * Math.cos(a) + (z - dome.z) * Math.sin(a) > apothem) return false
    }
    return true
  }
  for (const [a, b, c, d] of solids) if (x > a && x < c && z > b && z < d) return false
  return true
}
/** Take a step, sliding along whatever is in the way. */
export const step = (x: number, z: number, dx: number, dz: number): P2 =>
  free(x + dx, z + dz) ? [x + dx, z + dz] : free(x + dx, z) ? [x + dx, z] : free(x, z + dz) ? [x, z + dz] : [x, z]

const C = 0.3, X0 = -X, Z0 = -34, W = Math.ceil((2 * X) / C), D = Math.ceil((SOUTH - Z0) / C)
let grid: Uint8Array | undefined
const cell = (x: number, z: number) => [Math.min(W - 1, Math.max(0, Math.floor((x - X0) / C))), Math.min(D - 1, Math.max(0, Math.floor((z - Z0) / C)))] as const
const centre = (i: number): P2 => [X0 + ((i % W) + 0.5) * C, Z0 + (Math.floor(i / W) + 0.5) * C]
const clear = (a: P2, b: P2) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)
  for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
  return true
}
/** The closest place to stand near a point. */
export function nearest(x: number, z: number): P2 {
  if (free(x, z)) return [x, z]
  for (let r = 0.2; r < 8; r += 0.2) for (let a = 0; a < 6.28; a += 0.4) if (free(x + Math.cos(a) * r, z + Math.sin(a) * r)) return [x + Math.cos(a) * r, z + Math.sin(a) * r]
  return [0, 5]
}
export function path(from: P2, to: P2): P2[] {
  const goal = nearest(...to)
  if (clear(from, goal)) return [from, goal]
  if (!grid) { grid = new Uint8Array(W * D); for (let i = 0; i < W * D; i++) grid[i] = free(...centre(i)) ? 1 : 0 }
  const [gx, gz] = cell(...goal), [fx, fz] = cell(...from)
  const goalAt = gz * W + gx, startAt = fz * W + fx
  // Dijkstra from the goal over the grid, with buckets by distance.
  const dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1)
  dist[goalAt] = 0
  const buckets: number[][] = [[goalAt]]
  for (let b = 0; b < buckets.length && dist[startAt] === 1e9; b++) for (const i of buckets[b] ?? []) {
    if (Math.floor(dist[i]) !== b) continue
    const x = i % W, z = Math.floor(i / W)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const u = x + dx, v = z + dz, j = v * W + u
      if ((!dx && !dz) || u < 0 || v < 0 || u >= W || v >= D || (!grid[j] && j !== startAt)) continue
      const d = dist[i] + (dx && dz ? 1.415 : 1)
      if (d < dist[j] - 1e-4) { dist[j] = d; prev[j] = i; (buckets[Math.floor(d)] ??= []).push(j) }
    }
  }
  if (prev[startAt] < 0) return [from, goal]
  const cells: P2[] = [from]
  for (let i = prev[startAt]; i >= 0 && i !== goalAt; i = prev[i]) cells.push(centre(i))
  cells.push(goal)
  // Pull the string tight.
  const out: P2[] = [from]
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1
    while (j > i + 1 && !clear(cells[i], cells[j])) j--
    out.push(cells[j]); i = j
  }
  return out
}
