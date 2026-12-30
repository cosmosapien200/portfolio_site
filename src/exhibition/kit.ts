// Shared materials and helpers for the exhibits. Keeping these few keeps the room coherent and quick to draw.
import * as THREE from 'three'

/** What each exhibit module returns. */
export interface Exhibit {
  /** Built in its own frame: origin on the floor at the exhibit's middle, +x to the visitor's right, +z towards them. Metres. */
  group: THREE.Object3D
  /** Called every frame while the visitor is close enough to see it. `t` is seconds and stops while motion is paused. `near`: the visitor is standing at it. */
  update?(dt: number, t: number, near: boolean): void
  /** The one thing a visitor can do here. `label` is the button text for what pressing it would do next. */
  action?: { label(): string; run(): void }
  /** One plain sentence on what is showing now, read out by screen readers after an action. */
  status?(): string
  /** Short sounds. The engine sets this; call it freely, it does nothing when sound is off. */
  sound?: (name: 'lub' | 'dub' | 'tick' | 'shutter' | 'click') => void
  /** Called when the visitor walks away, to stop video and the like. */
  leave?(): void
}
export type Build = (kit: Kit) => Exhibit | Promise<Exhibit>

export const colors = {
  carbon: '#121212', graphite: '#26292b', steel: '#8b9194', mist: '#e9ebe8', paper: '#f9f9f9',
  sage: '#8fa596', sageDeep: '#5f7567', amber: '#e0a030', coral: '#d97b66', board: '#2f6b52', copper: '#c98a4b',
}

const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })

const FONT = { title: "'Space Grotesk Variable', sans-serif", body: "'Inter Variable', sans-serif", mono: "'IBM Plex Mono', monospace" }

export function makeKit(renderer: THREE.WebGLRenderer) {
  const mat = {
    graphite: std(colors.graphite, 0.62, 0.1), carbon: std('#17191a', 0.45, 0.1), mist: std(colors.mist, 0.7), paper: std('#f4f4f1', 0.85),
    steel: std('#a9afb2', 0.32, 0.9), dark: std('#3a3f42', 0.4, 0.85), brass: std('#c9a24a', 0.35, 0.9), copper: std(colors.copper, 0.35, 0.9),
    sage: std(colors.sage, 0.75), sageDeep: std(colors.sageDeep, 0.7), amber: std(colors.amber, 0.5), coral: std(colors.coral, 0.6),
    board: std(colors.board, 0.55, 0.05), wireRed: std('#b3372c', 0.5), wireBlack: std('#1b1b1b', 0.5), wireYellow: std('#d9a32e', 0.5),
  }
  /** A lit-from-within colour, the same day and night. */
  const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity })
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m)
    o.position.set(x, y, z)
    return o
  }
  /** A box placed by its centre. */
  const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z)
  const cylinder = (r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, sides = 40, r2 = r) => mesh(new THREE.CylinderGeometry(r2, r, h, sides), m, x, y, z)
  /** A round cable through the given points. */
  const cable = (points: [number, number, number][], r: number, m: THREE.Material) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 14, r, 8), m)

  const blob = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 8, 64, 64, 64)
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.26)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  })()
  /** A soft contact shadow lying flat. Put one under everything that rests on a surface. */
  const shadow = (w: number, d: number, x = 0, y = 0.004, z = 0, strength = 1) => {
    const o = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: strength, polygonOffset: true, polygonOffsetFactor: -2 }), x, y, z)
    o.rotation.x = -Math.PI / 2
    return o
  }
  const tune = (t: THREE.Texture) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return t
  }
  /**
   * A flat display. `draw` gets a 2D context in pixels (w * ppm by h * ppm); call `paint()` when the picture changes.
   * Transparent canvases work too: pass `clear: true` for text printed on a wall.
   */
  const panel = (w: number, h: number, ppm: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, opts: { clear?: boolean } = {}) => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * ppm); canvas.height = Math.round(h * ppm)
    const c = canvas.getContext('2d')!
    const texture = tune(new THREE.CanvasTexture(canvas))
    if (!opts.clear) { texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter }
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, transparent: !!opts.clear, depthWrite: !opts.clear, polygonOffset: true, polygonOffsetFactor: -1 }))
    const paint = () => {
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.globalAlpha = 1
      c.clearRect(0, 0, canvas.width, canvas.height)
      draw(c, canvas.width, canvas.height)
      texture.needsUpdate = true
    }
    paint()
    return { mesh: o, paint, canvas, texture }
  }
  const image = (url: string) => new THREE.TextureLoader().loadAsync(url).then(tune)
  return { THREE, mat, colors, fonts: FONT, glow, mesh, box, cylinder, cable, shadow, panel, image }
}
export type Kit = ReturnType<typeof makeKit>
