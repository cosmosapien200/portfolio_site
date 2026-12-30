import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Build, Exhibit, Kit } from '../kit'

// 5x7 font: five column bytes per character, lowest bit at the top. Only what the two texts need.
const raw = 'A7E1111117E C3E41414122 E7F49494941 F7F09090901 H7F0808087F I00417F4100 L7F40404040 M7F020C027F N7F0408107F O3E4141413E P7F09090906 R7F09192946 U3F4040403F 03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539 63C4A494930 70171090503 83649494936 9064949291E'
const font: Record<string, number[]> = { ' ': [0, 0, 0] }
for (const g of raw.split(' ')) font[g[0]] = [1, 3, 5, 7, 9].map((i) => parseInt(g.slice(i, i + 2), 16))
const columns = (s: string) => [...s].flatMap((ch) => [...font[ch], 0])
// 3x5 capitals for the two bar labels, one row per digit.
const small: Record<string, string> = { C: '74447', P: '75744', U: '55557', G: '74557' }

const PITCH = 4.6 / 32, LEFT = -2.92, MID = LEFT + 2.3, Y = 1.4, FACE = 0.45
// The hardware is drawn at 4.6 m wide, then brought down and across so it hides none of the wall text.
const SCALE = 0.78, SHIFT = 0.53
const BX = 2.45, BZ = 0.3

// Draw everything that never moves and shares a material in one go.
const weld = (THREE: Kit['THREE'], root: InstanceType<Kit['THREE']['Group']>, keep: unknown[]) => {
  root.updateMatrixWorld(true)
  const into = root.matrixWorld.clone().invert()
  const sets = new Map<InstanceType<Kit['THREE']['Material']>, InstanceType<Kit['THREE']['Mesh']>[]>()
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || keep.includes(o) || (o.material as { map?: unknown }).map) return
    const m = o.material as InstanceType<Kit['THREE']['Material']>
    sets.set(m, [...(sets.get(m) ?? []), o])
  })
  for (const [m, list] of sets) {
    if (list.length < 2) continue
    const g = mergeGeometries(list.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld).applyMatrix4(into)))
    list.forEach((o) => o.removeFromParent())
    root.add(new THREE.Mesh(g, m))
  }
}

const build: Build = ({ THREE, mat, colors, fonts, mesh, box, cylinder, cable, shadow, panel, glow }) => {
  const group = new THREE.Group()
  const rig = new THREE.Group()
  rig.scale.setScalar(SCALE)
  rig.position.set(SHIFT, 0.7 * (1 - SCALE), FACE * (1 - SCALE))
  group.add(rig)
  const add = <T extends InstanceType<typeof THREE.Object3D>>(o: T) => (rig.add(o), o)
  const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const at = <T extends { translate(x: number, y: number, z: number): T }>(g: T, x: number, y: number, z: number) => g.translate(x, y, z)
  const matrix = new THREE.Matrix4()
  const repeat = (g: NonNullable<ConstructorParameters<typeof THREE.InstancedMesh>[0]>, m: InstanceType<typeof THREE.Material>, spots: [number, number, number][]) => {
    const o = new THREE.InstancedMesh(g, m, spots.length)
    spots.forEach((p, i) => o.setMatrixAt(i, matrix.makeTranslation(...p)))
    return add(o)
  }

  // --- four modules: white LED block, circuit board behind, chip behind that ---
  const faces = [], boards = [], chips = []
  for (let i = 0; i < 4; i++) {
    const x = LEFT + (i + 0.5) * 1.15
    faces.push(at(new RoundedBoxGeometry(1.142, 1.15, 0.2, 2, 0.008), x, Y, FACE - 0.1))
    boards.push(at(new THREE.BoxGeometry(1.146, 1.19, 0.035), x, Y, 0.233))
    chips.push(at(new THREE.BoxGeometry(0.62, 0.22, 0.07), x, Y, 0.18))
  }
  add(mesh(mergeGeometries(faces), std('#c6c8cc', 0.6)))
  add(mesh(mergeGeometries(boards), std('#1d4a7a', 0.5)))
  add(mesh(mergeGeometries(chips), mat.carbon))
  const spot = (col: number, row: number, z: number): [number, number, number] => [LEFT + (col + 0.5) * PITCH, Y + (3.5 - row) * PITCH, z]
  const spots = (z: number) => Array.from({ length: 256 }, (_, i) => spot(i >> 3, i & 7, z))
  repeat(new THREE.RingGeometry(0.052, 0.062, 18), std('#9a9698', 0.6), spots(FACE + 0.001))
  const leds = repeat(new THREE.CircleGeometry(0.052, 18), glow('#ffffff'), spots(FACE + 0.0015))
  const on = new THREE.Color('#ff3a26'), off = new THREE.Color('#ab9596')

  // Pin headers at both ends, and screws on the board's ears.
  const pins: [number, number, number][] = []
  for (const x of [LEFT - 0.075, LEFT + 4.675]) {
    add(box(0.05, 0.62, 0.07, mat.carbon, x + (x < MID ? 0.05 : -0.05), Y, 0.22))
    for (let i = 0; i < 5; i++) pins.push([x, Y + (i - 2) * 0.11, 0.22])
  }
  repeat(new THREE.BoxGeometry(0.11, 0.022, 0.022), mat.brass, pins)

  // Two steel feet.
  for (const x of [MID - 1.6, MID + 1.6]) {
    add(shadow(0.6, 0.72, x, 0.702, 0.1))
    add(mesh(new RoundedBoxGeometry(0.34, 0.035, 0.52, 2, 0.008), mat.steel, x, 0.718, 0.08))
    add(box(0.16, 0.2, 0.06, mat.steel, x, 0.83, 0.185))
    add(box(0.16, 0.03, 0.14, mat.steel, x, 0.815, 0.27))
    for (const dx of [-0.11, 0.11]) add(cylinder(0.022, 0.012, mat.dark, x + dx, 0.74, 0.25, 16))
    add(cylinder(0.022, 0.012, mat.dark, x, 0.9, 0.151, 16)).rotation.x = Math.PI / 2
  }

  // --- ESP32 dev board, 36 times life size like the display, standing on its own foot ---
  const by = 1.72, front = BZ + 0.025
  add(shadow(0.8, 0.6, 2.25, 0.702, 0.22))
  add(mesh(new RoundedBoxGeometry(0.42, 0.035, 0.4, 2, 0.008), mat.steel, 2.25, 0.718, 0.22))
  add(box(0.09, 0.5, 0.045, mat.steel, 2.25, 0.96, BZ - 0.048))
  add(mesh(new RoundedBoxGeometry(0.98, 1.8, 0.045, 2, 0.02), std('#1c2023', 0.45), BX, by, BZ))
  for (const x of [-0.41, 0.41]) for (const y of [-0.82, 0.82]) {
    add(mesh(new THREE.RingGeometry(0.028, 0.048, 24), mat.brass, BX + x, by + y, front))
    add(mesh(new THREE.CircleGeometry(0.028, 24), mat.carbon, BX + x, by + y, front - 0.001))
  }
  add(mesh(new RoundedBoxGeometry(0.62, 0.84, 0.035, 2, 0.008), mat.dark, BX, by + 0.4, front + 0.008))
  add(mesh(new RoundedBoxGeometry(0.54, 0.6, 0.075, 2, 0.015), mat.steel, BX, by + 0.29, front + 0.035))
  const header: [number, number, number][] = []
  for (const x of [-0.425, 0.425]) {
    add(box(0.075, 1.4, 0.035, mat.carbon, BX + x, by - 0.01, front + 0.015))
    for (let i = 0; i < 15; i++) header.push([BX + x, by - 0.01 + (i - 7) * 0.09, front + 0.05])
  }
  repeat(new THREE.BoxGeometry(0.028, 0.028, 0.06), mat.brass, header)
  add(mesh(new RoundedBoxGeometry(0.28, 0.2, 0.09, 2, 0.02), mat.steel, BX, by - 0.83, front + 0.04))
  for (const x of [-0.24, 0.24]) {
    add(box(0.14, 0.14, 0.05, mat.steel, BX + x, by - 0.72, front + 0.02))
    add(cylinder(0.042, 0.04, mat.carbon, BX + x, by - 0.72, front + 0.06, 20)).rotation.x = Math.PI / 2
  }
  add(box(0.16, 0.16, 0.045, mat.carbon, BX - 0.1, by - 0.42, front + 0.015))
  add(box(0.09, 0.2, 0.05, mat.carbon, BX + 0.2, by - 0.42, front + 0.018))
  add(box(0.045, 0.07, 0.025, glow('#ff4a30'), BX + 0.06, by - 0.57, front + 0.012))
  const silk = panel(0.6, 0.14, 700, (c, W, H) => {
    c.fillStyle = '#e9ebe8'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = `600 ${H * 0.62}px ${fonts.mono}`
    c.fillText('ESP32', W / 2, H / 2)
  }, { clear: true })
  silk.mesh.position.set(BX, by - 0.19, front + 0.002)
  add(silk.mesh)
  add(mesh(new RoundedBoxGeometry(0.2, 0.2, 0.1, 2, 0.025), mat.carbon, BX, by - 0.99, front + 0.04))
  add(cable([[BX, by - 1.04, front + 0.04], [BX, 0.77, 0.34], [BX - 0.02, 0.73, 0.24], [BX - 0.1, 0.72, -0.1], [2.3, 0.72, -0.38], [2.28, 0.5, -0.45], [2.25, 0.015, -0.5]], 0.025, mat.wireBlack))

  // Three wires, each with a flag saying what it carries.
  const x0 = LEFT + 4.72, x1 = BX - 0.45
  for (const [i, [name, m]] of ([['CS', mat.wireYellow], ['CLK', mat.sage], ['DIN', mat.wireRed]] as const).entries()) {
    const ya = Y + (1 - i) * 0.11, yb = by + 0.17 - i * 0.36, ym = 1.8 - i * 0.3
    add(cable([[x0, ya, 0.22], [x0 + 0.08, ya, 0.36], [(x0 + x1) / 2, ym, 0.56], [x1 - 0.02, yb, 0.5], [x1 + 0.025, yb, front + 0.09]], 0.018, m))
    add(box(0.07, 0.05, 0.09, mat.carbon, x1 + 0.025, yb, front + 0.08))
    const tag = panel(0.25, 0.12, 500, (c, W, H) => {
      c.fillStyle = '#f9f9f9'; c.fillRect(0, 0, W, H)
      c.fillStyle = '#121414'; c.textAlign = 'center'; c.textBaseline = 'middle'
      c.font = `600 ${H * 0.68}px ${fonts.mono}`
      c.fillText(name, W / 2, H * 0.54)
    })
    tag.mesh.position.set((x0 + x1) / 2, ym, 0.585)
    add(tag.mesh)
  }

  // --- what is on the display ---
  const modes = ['time', 'text', 'bars'] as const
  let mode = 0, scroll = 0, step = 0, key = ''
  let frame = new Uint8Array(32) // one byte per column, lowest bit at the top
  const message = columns('HELLO FROM CHENNAI')
  const picture = (t: number) => {
    const next = new Uint8Array(32)
    if (modes[mode] === 'time') {
      const d = new Date()
      const two = (n: number) => String(n).padStart(2, '0')
      next.set(columns(two(d.getHours())), 3)
      next.set(columns(two(d.getMinutes())), 18)
      if (t % 1 < 0.5) next[15] = 0x14
    } else if (modes[mode] === 'text') {
      const x = Math.floor(scroll) - 32
      for (let i = 0; i < 32; i++) next[i] = message[i + x] ?? 0
    } else {
      // Invented readings that wander.
      const s = Math.floor(t * 4) / 4
      ;['CPU', 'GPU'].forEach((name, n) => {
        const x = n * 17
        ;[...name].forEach((ch, k) => [...small[ch]].forEach((bits, row) => {
          for (let b = 0; b < 3; b++) if (Number(bits) & (4 >> b)) next[x + k * 4 + b] |= 1 << row
        }))
        const load = 0.55 + 0.3 * Math.sin(s * (0.9 + n * 0.35) + n * 2) + 0.14 * Math.sin(s * 3.1 + n * 4)
        for (let i = 0; i < 15; i++) next[x + i] |= i < Math.round(load * 15) ? 0xc0 : 0x80
      })
    }
    return next
  }

  const word = () => {
    const module = (step >> 3) & 3, row = step & 7
    let value = 0
    for (let b = 0; b < 8; b++) value = (value << 1) | ((frame[module * 8 + b] >> row) & 1)
    return { module, row, value, bits: ((row + 1) << 8) | value }
  }
  const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, '0')}`

  group.add(mesh(new RoundedBoxGeometry(3.86, 1.16, 0.035, 2, 0.01), mat.graphite, 0.6, 3, -2.385))
  const scope = panel(3.8, 1.1, 400, (c, W, H) => {
    c.fillStyle = '#121414'; c.fillRect(0, 0, W, H)
    const w = word()
    c.textBaseline = 'alphabetic'
    c.font = `400 30px ${fonts.body}`
    c.fillStyle = '#ebedea'; c.fillText('Slowed down so you can see it', 40, 50)
    c.textAlign = 'right'; c.fillStyle = '#a1a8a5'
    c.fillText(modes[mode] === 'bars' ? 'CPU and GPU values here are made up' : 'One 16-bit word on three wires', W - 40, 50)
    c.textAlign = 'left'

    const left = 150, bit = 56, end = left + bit * 16, high = 58
    const y = [146, 242, 338]
    c.font = `500 40px ${fonts.mono}`
    ;['CS', 'CLK', 'DIN'].forEach((n, i) => { c.fillStyle = '#a1a8a5'; c.fillText(n, 40, y[i] - 16) })
    c.strokeStyle = '#272c2d'; c.lineWidth = 2
    for (let i = 0; i <= 16; i += 4) { c.beginPath(); c.moveTo(left + i * bit, 76); c.lineTo(left + i * bit, 350); c.stroke() }
    const trace = (color: string, pts: [number, number][]) => {
      c.strokeStyle = color; c.lineWidth = 4; c.lineJoin = 'round'
      c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.stroke()
    }
    // Chip select rises only after the word for the last module in the chain.
    const cs: [number, number][] = w.module === 0 ? [[left - 30, y[0] - high], [left - 14, y[0] - high], [left - 14, y[0]]] : [[left - 30, y[0]]]
    cs.push([end + 10, y[0]])
    if (w.module === 3) cs.push([end + 10, y[0] - high], [end + 34, y[0] - high])
    trace('#e6ab42', cs)
    const clk: [number, number][] = [[left - 30, y[1]]], din: [number, number][] = []
    for (let i = 0; i < 16; i++) {
      const b = (w.bits >> (15 - i)) & 1, a = left + i * bit
      clk.push([a + bit * 0.4, y[1]], [a + bit * 0.4, y[1] - high], [a + bit * 0.8, y[1] - high], [a + bit * 0.8, y[1]])
      din.push([a, y[2] - b * high], [a + bit, y[2] - b * high])
      c.fillStyle = i < 8 ? '#a1a8a5' : '#ec8b73'
      c.font = `500 34px ${fonts.mono}`
      c.textAlign = 'center'; c.fillText(String(b), a + bit / 2, 394)
    }
    clk.push([end + 34, y[1]])
    trace('#9ac3ab', clk); trace('#ec8b73', din)
    c.font = `400 28px ${fonts.body}`
    c.fillStyle = '#a1a8a5'; c.fillText('register (which row)', left + bit * 4, 428)
    c.fillStyle = '#ec8b73'; c.fillText('value (which LEDs)', left + bit * 12, 428)

    c.textAlign = 'left'
    const tx = end + 66
    c.fillStyle = '#ebedea'; c.font = `500 50px ${fonts.mono}`
    c.fillText(`row ${w.row + 1}, ${hex(w.value)}`, tx, 186)
    c.fillStyle = '#a1a8a5'; c.font = `400 34px ${fonts.mono}`
    c.fillText(`register ${hex(w.row + 1)}`, tx, 260)
    c.fillText(`module ${w.module + 1} of 4`, tx, 312)
  })
  scope.mesh.position.set(0.6, 3, -2.366)
  group.add(scope.mesh)

  const draw = (t: number) => {
    const next = picture(t)
    const k = `${mode},${next.join()}`
    if (k === key) return false
    key = k
    frame = next
    for (let i = 0; i < 256; i++) leds.setColorAt(i, (next[i >> 3] >> (i & 7)) & 1 ? on : off)
    leds.instanceColor!.needsUpdate = true
    return true
  }
  let now = 0, age = 0, shown = 0
  draw(0)
  scope.paint()

  weld(THREE, rig, [])
  const ex: Exhibit = {
    group,
    update(dt, t) {
      now = t
      if (modes[mode] === 'text') scroll = (scroll + dt * 14) % (message.length + 32)
      const changed = draw(t)
      age += dt; shown += dt
      if (age >= 1) {
        age = 0
        step = (step + 1) % 32
        scope.paint()
        shown = 0
      } else if (changed && shown > 0.2) { scope.paint(); shown = 0 }
    },
    action: {
      label: () => ['Send a message', 'Show CPU and GPU', 'Show the time'][mode],
      run() {
        mode = (mode + 1) % 3
        // Start with the first letters already coming on screen.
        scroll = 30
        draw(now)
        scope.paint()
        ex.sound?.('click')
      },
    },
    status: () => ['The display shows the time.', 'The display is scrolling: Hello from Chennai.', 'The display shows two bars for CPU and GPU, with made-up values.'][mode],
  }
  return ex
}
export default build
