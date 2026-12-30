// BeatTag: a wall of 1,000 pegs, each an impostor. The ones that would get in stand proud.
import type * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Build, Exhibit } from '../kit'

const COLS = 40, ROWS = 25, PITCH = 0.11, X = 0.6, Y = 1.95, W = 4.6, H = 2.9
const FACE = -1.31, WALL = -1.4, PROUD = 0.085
// The same people as the 2D demo: the first 12 get past both systems, the other 20 only the old one.
const wrong = Array.from({ length: 32 }, (_, i) => (i * 389 + 173) % 1000)
const extras = wrong.slice(12)

const build: Build = (kit) => {
  const { THREE, mat, fonts } = kit
  const group = new THREE.Group()

  // --- the board, stood off the wall in a steel frame ---
  group.add(kit.box(W, H, 0.05, new THREE.MeshStandardMaterial({ color: '#e3e4df', roughness: 0.85 }), X, Y, FACE - 0.025))
  const rail = 0.026, steel: T.BufferGeometry[] = []
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => steel.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z))
  for (const s of [-1, 1]) {
    bar(W + rail * 2, rail, 0.085, X, Y + s * (H + rail) / 2, FACE - 0.022)
    bar(rail, H, 0.085, X + s * (W + rail) / 2, Y, FACE - 0.022)
    for (const t of [-1, 1]) bar(0.09, 0.09, FACE - 0.05 - WALL, X + s * (W / 2 - 0.3), Y + t * (H / 2 - 0.3), (FACE - 0.05 + WALL) / 2)
  }
  group.add(new THREE.Mesh(mergeGeometries(steel), mat.steel))

  // A soft rectangular shadow, thrown a little downwards.
  const shade = document.createElement('canvas')
  shade.width = 256; shade.height = 176
  const sc = shade.getContext('2d')!
  sc.filter = 'blur(12px)'
  sc.fillStyle = 'rgba(0,0,0,.34)'
  sc.fillRect(28, 28, 200, 120)
  const cast = kit.mesh(new THREE.PlaneGeometry((W * 256) / 200, (H * 176) / 120), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, depthWrite: false }), X + 0.03, Y - 0.09, WALL + 0.008)
  group.add(cast)

  // --- pegs: turned, with a chamfered head ---
  const turned = [[[0.039, -0.09], [0.039, 0.028]], [[0.039, 0.028], [0.031, 0.038]], [[0.031, 0.038], [0, 0.04]]]
  const peg = mergeGeometries(turned.map((p) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 8))).rotateX(Math.PI / 2)
  const pegs = new THREE.InstancedMesh(peg, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }), COLS * ROWS)
  const contact = (kit.shadow(1, 1).material as T.MeshBasicMaterial).clone()
  contact.opacity = 0.75
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), contact, COLS * ROWS)
  const rest = new THREE.Color('#97a49b'), lit = new THREE.Color(kit.colors.coral), tone = new THREE.Color()
  const m = new THREE.Matrix4()
  /** `p` runs from 0, flush and grey, to 1, standing proud and coral. */
  const set = (n: number, p: number) => {
    const x = X + ((n % COLS) - (COLS - 1) / 2) * PITCH, y = Y + ((ROWS - 1) / 2 - Math.floor(n / COLS)) * PITCH
    pegs.setMatrixAt(n, m.makeTranslation(x, y, FACE + p * PROUD))
    pegs.setColorAt(n, tone.lerpColors(rest, lit, p))
    const size = 0.125 + p * 0.035
    shadows.setMatrixAt(n, m.makeScale(size, size, 1).setPosition(x + 0.006 + p * 0.016, y - 0.012 - p * 0.028, FACE + 0.002))
  }
  const commit = () => { pegs.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = pegs.instanceColor!.needsUpdate = true }
  for (let n = 0; n < COLS * ROWS; n++) set(n, 0)
  for (const n of wrong) set(n, 1)
  commit()
  group.add(shadows, pegs)

  // --- words on the wall ---
  let on = false
  const line = (c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, font: string, weight = 500) => {
    c.fillStyle = color; c.font = `${weight} ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(text, x, y)
  }
  const title = kit.panel(W, 0.2, 320, (c, w, h) => line(c, '1,000 impostors, each trying to pass as someone else', w / 2, h / 2, 48, '#1a1c1d', fonts.title), { clear: true })
  title.mesh.position.set(X, Y + H / 2 + 0.17, WALL + 0.012)
  const caption = kit.panel(W, 0.36, 320, (c, w) => {
    line(c, on ? '12 of 1,000 get in. Equal error rate 1.17%.' : '32 of 1,000 get in. Equal error rate about 3.2%.', w / 2, 36, 60, '#1a1c1d', fonts.title, 600)
    line(c, 'Drawn to scale from measured error rates, rounded to whole people.', w / 2, 94, 36, '#33383a', fonts.body, 400)
  }, { clear: true })
  caption.mesh.position.set(X, Y - H / 2 - 0.25, WALL + 0.012)
  group.add(title.mesh, caption.mesh)

  const proud = extras.map(() => 1), started = extras.map(() => true)
  let since = 9, idle = 0
  const ex: Exhibit = {
    group,
    update(dt, _t, near) {
      since += dt
      // With motion paused every frame has dt 0 and they simply change. A lone redraw doesn't count.
      idle = dt > 0 ? 0 : idle + 1
      const snap = idle > 1
      const target = on ? 0 : 1
      let moved = false
      extras.forEach((n, i) => {
        // One after another.
        if (proud[i] === target || (!snap && (since < i * 0.05 || dt === 0))) return
        if (!started[i]) { started[i] = true; if (near && !snap) ex.sound?.('click') }
        proud[i] = snap ? target : target ? Math.min(1, proud[i] + dt / 0.2) : Math.max(0, proud[i] - dt / 0.2)
        set(n, proud[i])
        moved = true
      })
      if (moved) commit()
    },
    action: {
      label: () => (on ? 'Switch BeatTag off' : 'Switch BeatTag on'),
      run() {
        on = !on
        since = idle = 0
        started.fill(false)
        caption.paint()
      },
    },
    status: () => (on ? 'With BeatTag, 12 of 1,000 impostors get in. Equal error rate 1.17%.' : 'Before BeatTag, 32 of 1,000 impostors get in. Equal error rate about 3.2%.'),
  }
  return ex
}
export default build
