// Turns the hall's boxes into flat faces and gives each one a patch of the light map.
// The baker writes those patches and the renderer reads them, so both must use this.
import { H, NORTH, SOUTH, X, boxes, dome, domeCorners, type Mat, type V3 } from '../data/hall'

export interface Face { o: V3; u: V3; v: V3; n: V3; mat: Mat; w: number; h: number; px: number; py: number }
export const SIZE = 1024
export const RANGE = 4 // brightest value the map can hold
const PAD = 2
const density = (m: Mat) => (m === 'ceiling' ? 7 : m === 'floor' ? 17 : m === 'frame' ? 5 : m === 'plinth' || m === 'bench' ? 22 : 14)
const len = (a: V3) => Math.hypot(...a)

export function faces(): Face[] {
  const out: Face[] = []
  const add = (o: V3, u: V3, v: V3, n: V3, mat: Mat) => {
    const d = density(mat)
    out.push({ o, u, v, n, mat, w: Math.max(2, Math.ceil(len(u) * d)), h: Math.max(2, Math.ceil(len(v) * d)), px: 0, py: 0 })
  }
  for (const { min: [x0, y0, z0], max: [x1, y1, z1], mat } of boxes) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0
    // Faces nobody can see are left out.
    if (y1 < H + 0.05 && y1 !== H) add([x0, y1, z1], [dx, 0, 0], [0, 0, -dz], [0, 1, 0], mat)
    if (mat === 'floor') continue
    if (y0 > 0) add([x0, y0, z0], [dx, 0, 0], [0, 0, dz], [0, -1, 0], mat)
    if (x1 < X) add([x1, y0, z1], [0, 0, -dz], [0, dy, 0], [1, 0, 0], mat)
    if (x0 > -X) add([x0, y0, z0], [0, 0, dz], [0, dy, 0], [-1, 0, 0], mat)
    if (z1 < SOUTH && dx > 0.06) add([x0, y0, z1], [dx, 0, 0], [0, dy, 0], [0, 0, 1], mat)
    if (z0 > NORTH && dx > 0.06) add([x1, y0, z0], [-dx, 0, 0], [0, dy, 0], [0, 0, -1], mat)
  }
  const r = dome.r + 0.1
  add([dome.x - r, 0, NORTH - 0.3], [r * 2, 0, 0], [0, 0, dome.z - r - NORTH + 0.3], [0, 1, 0], 'dome')
  for (let i = 0; i < dome.sides - 1; i++) {
    const [ax, az] = domeCorners[i], [bx, bz] = domeCorners[i + 1]
    const l = Math.hypot(bx - ax, bz - az)
    const n: V3 = [-(bz - az) / l, 0, (bx - ax) / l]
    const inward = n[0] * (dome.x - ax) + n[2] * (dome.z - az) > 0
    add([ax, 0, az], [bx - ax, 0, bz - az], [0, 3.2, 0], inward ? n : [-n[0], 0, -n[2]], 'dome')
  }
  // Shelf packing, tallest first.
  let x = PAD, y = PAD, shelf = 0
  for (const f of out.toSorted((a, b) => b.h - a.h || b.w - a.w)) {
    if (x + f.w + PAD > SIZE) { x = PAD; y += shelf + PAD * 2; shelf = 0 }
    f.px = x; f.py = y
    x += f.w + PAD * 2
    shelf = Math.max(shelf, f.h)
  }
  if (y + shelf + PAD > SIZE) throw new Error(`Light map is full: needs ${y + shelf} rows`)
  return out
}
