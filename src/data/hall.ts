// The exhibition hall, in metres. x runs east, z runs south, y is up.
// This one file draws the floor plan, builds the 3D room, sets what you can bump into,
// and is what `bun run bake` lights. Run that again after changing anything here.
export type V3 = [number, number, number]
export type Mat = 'floor' | 'wall' | 'ceiling' | 'sage' | 'graphite' | 'plinth' | 'bench' | 'dome' | 'frame'
export interface Box { min: V3; max: V3; mat: Mat; solid?: boolean }

export interface Station {
  id: string
  letter: string
  /** Middle of the exhibit, on the floor. */
  at: [x: number, z: number]
  /** The direction a visitor looks when facing it. */
  look: 'west' | 'east' | 'north'
  /** How far back the visitor stands. */
  back: number
  /** Height the visitor looks at. */
  eye: number
  /** Furniture in the exhibit's own frame: +x is the visitor's right, +z is towards the visitor. */
  furniture: { x: [number, number]; y: [number, number]; z: [number, number]; mat: Mat }[]
  /** Where the wall text hangs, in the same frame. */
  text: V3
  /** The bay outline on the plan: x0, z0, x1, z1. */
  bay: [number, number, number, number]
  /** What the button does. */
  verb: string
}

export const H = 4.8
export const X = 12
export const SOUTH = 14
export const NORTH = -18
const T = 0.3
export const PARTITION = 3.5

export const stations: Station[] = [
  {
    id: 'pcgkolect', letter: 'A', at: [-8.6, 7.4], look: 'west', back: 4.6, eye: 1.45,
    furniture: [{ x: [-2.9, 2.9], y: [0.78, 0.86], z: [-0.55, 0.75], mat: 'plinth' }, { x: [-2.6, -2.3], y: [0, 0.78], z: [-0.4, 0.6], mat: 'graphite' }, { x: [2.3, 2.6], y: [0, 0.78], z: [-0.4, 0.6], mat: 'graphite' }],
    text: [4.4, 2.6, -3.36], bay: [-12, 1, -5, 14], verb: 'Move the sensor',
  },
  {
    id: 'beattag', letter: 'B', at: [10.6, 9.4], look: 'east', back: 5.6, eye: 1.8,
    furniture: [], text: [-3.1, 1.75, -1.36], bay: [5.4, 5, 12, 14], verb: 'Switch BeatTag on',
  },
  {
    id: 'weberrand', letter: 'C', at: [-9.8, -4], look: 'west', back: 5.4, eye: 1.6,
    furniture: [{ x: [1.3, 3.5], y: [0, 0.5], z: [-0.6, 0.5], mat: 'plinth' }],
    text: [3.55, 2.35, -2.16], bay: [-12, -9, -5, 1], verb: 'Play the film',
  },
  {
    id: 'scanforge', letter: 'D', at: [8.6, -0.5], look: 'east', back: 3.7, eye: 1.3,
    furniture: [{ x: [-0.75, 0.75], y: [0, 0.8], z: [-0.75, 0.75], mat: 'plinth' }, { x: [-0.16, 0.16], y: [0, 0.9], z: [1.35, 1.6], mat: 'graphite' }],
    text: [-3.3, 1.95, -3.36], bay: [5.4, -6, 12, 5], verb: 'Scan again',
  },
  {
    id: 'stegochat', letter: 'E', at: [-11, -13.5], look: 'west', back: 5, eye: 1.75,
    furniture: [], text: [3.1, 1.75, -0.96], bay: [-12, -18, -5, -9], verb: 'Look at the lowest bits',
  },
  {
    id: 'quickdisplay', letter: 'F', at: [9.6, -12], look: 'east', back: 4.9, eye: 1.5,
    furniture: [{ x: [-2.5, 2.5], y: [0, 0.7], z: [-0.4, 0.4], mat: 'graphite' }],
    text: [-3.9, 1.75, -2.36], bay: [5.4, -18, 12, -6], verb: 'Send another message',
  },
  {
    id: 'celestial-catalogue', letter: 'G', at: [0, -25.76], look: 'north', back: 0.6, eye: 3.4,
    furniture: [], text: [2.3, 1.75, -6.6], bay: [-7.7, -33.5, 7.7, -18], verb: 'Skip ahead three hours',
  },
]

const turn = { west: (x: number, z: number) => [z, -x], east: (x: number, z: number) => [-z, x], north: (x: number, z: number) => [x, z] } as const
/** Exhibit frame to hall. */
export const place = (s: Station, x: number, z: number): [number, number] => {
  const [dx, dz] = turn[s.look](x, z)
  return [s.at[0] + dx, s.at[1] + dz]
}
export const angleOf = { north: 0, west: Math.PI / 2, east: -Math.PI / 2 } as const
export const viewpoint = (s: Station) => place(s, 0, s.back)

/** The twelve-sided room at the north end. */
export const dome = { x: 0, z: -25.76, sides: 12, r: 7.727 }
export const domeCorners = Array.from({ length: dome.sides }, (_, i): [number, number] => {
  const a = Math.PI / 2 + Math.PI / dome.sides + (i * 2 * Math.PI) / dome.sides // starts beside the door, which faces south
  return [dome.x + Math.cos(a) * dome.r, dome.z + Math.sin(a) * dome.r]
})

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: Mat, solid = true): Box => ({ min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)], mat, solid })

export const walls: Box[] = [
  box(-X - T, -X, 0, H, NORTH - T, SOUTH + T, 'wall'),
  box(X, X + T, 0, H, NORTH - T, SOUTH + T, 'wall'),
  box(-X, X, 0, H, SOUTH, SOUTH + T, 'wall'),
  box(-X, -2, 0, H, NORTH - T, NORTH, 'graphite'),
  box(2, X, 0, H, NORTH - T, NORTH, 'graphite'),
  box(-2, 2, 3.1, H, NORTH - T, NORTH, 'graphite', false),
]
export const partitions: Box[] = [
  box(-X, -5, 0, PARTITION, 0.88, 1.12, 'wall'),
  box(-X, -5, 0, PARTITION, -9.12, -8.88, 'sage'),
  box(5.4, X, 0, PARTITION, 4.88, 5.12, 'sage'),
  box(5.4, X, 0, PARTITION, -6.12, -5.88, 'wall'),
]
export const furniture: Box[] = stations.flatMap((s) =>
  s.furniture.map((f) => {
    const [ax, az] = place(s, f.x[0], f.z[0]), [bx, bz] = place(s, f.x[1], f.z[1])
    return box(ax, bx, f.y[0], f.y[1], az, bz, f.mat)
  }),
)
export const seats: Box[] = [box(-0.32, 0.32, 0.36, 0.44, 0.4, 3.2, 'bench'), box(-0.2, 0.2, 0, 0.36, 0.7, 0.9, 'graphite'), box(-0.2, 0.2, 0, 0.36, 2.7, 2.9, 'graphite')]

// Two long rooflights, each a run of glazed bays between deep fins.
export const lights = [[-9.4, -6.4], [6.4, 9.4], [-1.5, 1.5]] as const
export const rooflights = lights.map(([x0, x1]) => ({ x0, x1, z0: NORTH + 1.4, z1: SOUTH - 1.4 }))
const FIN = 1.15
const ceiling: Box[] = []
{
  const xs = [-X, ...rooflights.toSorted((a, b) => a.x0 - b.x0).flatMap((r) => [r.x0, r.x1]), X]
  for (let i = 0; i < xs.length; i += 2) ceiling.push(box(xs[i], xs[i + 1], H, H + 0.55, NORTH, SOUTH, 'ceiling', false))
  for (const r of rooflights) {
    ceiling.push(box(r.x0, r.x1, H, H + 0.55, NORTH, r.z0, 'ceiling', false), box(r.x0, r.x1, H, H + 0.55, r.z1, SOUTH, 'ceiling', false))
    for (let z = r.z0 + FIN; z < r.z1 - 0.2; z += FIN) ceiling.push(box(r.x0, r.x1, H + 0.02, H + 0.5, z - 0.05, z + 0.05, 'frame', false))
  }
}
export const boxes: Box[] = [
  box(-X, X, -0.2, 0, NORTH, SOUTH, 'floor', false),
  box(-2, 2, -0.2, 0, NORTH - T, NORTH, 'floor', false),
  ...ceiling, ...walls, ...partitions, ...furniture, ...seats,
]

/** The amber line set into the floor. It passes every exhibit. */
export const line: [number, number][][] = [
  [[1.1, 14], [1.1, -25.76]],
  ...stations.filter((s) => s.look !== 'north').map((s): [number, number][] => {
    const [vx, vz] = viewpoint(s)
    return [[1.1, vz], [vx, vz]]
  }),
]

/** Reflectance of each surface. */
export const albedo: Record<Mat, V3> = {
  floor: [0.42, 0.42, 0.41], wall: [0.84, 0.835, 0.815], ceiling: [0.8, 0.8, 0.79], sage: [0.43, 0.5, 0.44],
  graphite: [0.1, 0.105, 0.11], plinth: [0.8, 0.795, 0.775], bench: [0.52, 0.4, 0.28], dome: [0.05, 0.055, 0.07], frame: [0.8, 0.8, 0.79],
}
export const start = { x: 3.4, z: 12.8, yaw: 0.56 }
/** Where the picture on the homepage is taken from. The page works out its labels from this. */
export const poster = { x: 4.6, z: 12.4, yaw: 0.74, pitch: 0.02, fov: 50, aspect: 2.2 }
/** Hall position to a point on that picture, in percent. */
export const onPoster = (x: number, y: number, z: number) => {
  const { yaw, pitch, fov, aspect } = poster
  const dx = x - poster.x, dy = y - 1.65, dz = z - poster.z
  const rx = dx * Math.cos(yaw) - dz * Math.sin(yaw), f = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
  const depth = f * Math.cos(pitch) + dy * Math.sin(pitch), up = dy * Math.cos(pitch) - f * Math.sin(pitch)
  const k = Math.tan((fov * Math.PI) / 360)
  return { left: 50 + (50 * rx) / (depth * k * aspect), top: 50 - (50 * up) / (depth * k), depth }
}
