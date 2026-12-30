// PCGKolect: the signal chain at about 12 times life size, with a screen behind showing a simulated heart sound.
import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heart, labelAt, noise } from '../../scripts/signal'
import type { Build, Exhibit } from '../kit'

// The boards lean back so they read from a standing eye. K keeps the chain clear of the wall text at the right.
const RR = 0.84, TOP = 0.86, TILT = 0.96, K = 0.92
const INK = '#ebedea', MUTED = '#a1a8a5', AMBER = '#e6ab42', SAGE = '#9ac3ab', CORAL = '#ec8b73'
type V = [number, number, number]

const build: Build = (kit) => {
  const { THREE, mat, fonts } = kit
  const group = new THREE.Group()
  const std = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const blue = std('#22386b', 0.5), resistor = std('#4f93bd', 0.45), brown = std('#6b3f22'), orange = std('#d9771f'), ceramic = std('#e6dfc9', 0.5)

  // Everything that never moves is merged by material, so detail costs triangles and not draw calls.
  const makeBin = () => {
    const bins = new Map<T.Material, T.BufferGeometry[]>()
    return {
      add(m: T.Material, g: T.BufferGeometry, at?: T.Matrix4) {
        const n = g.index ? g.toNonIndexed() : g
        if (at) n.applyMatrix4(at)
        if (!bins.has(m)) bins.set(m, [])
        bins.get(m)!.push(n)
      },
      into(parent: T.Object3D) { for (const [m, gs] of bins) parent.add(new THREE.Mesh(mergeGeometries(gs), m)) },
    }
  }
  const still = makeBin()
  let bin = still, frame = new THREE.Matrix4()
  const put = (m: T.Material, g: T.BufferGeometry, x = 0, y = 0, z = 0) => bin.add(m, g.translate(x, y, z), frame)
  const box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) => put(m, new THREE.BoxGeometry(w, h, d), x, y, z)
  const soft = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.006) => put(m, new RoundedBoxGeometry(w, h, d, 1, r), x, y, z)
  const cyl = (m: T.Material, r: number, h: number, x: number, y: number, z: number, sides = 20) => put(m, new THREE.CylinderGeometry(r, r, h, sides), x, y, z)
  const curve = (points: V[]) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
  const wire = (m: T.Material, points: V[], r = 0.009) => {
    const c = curve(points)
    still.add(m, new THREE.TubeGeometry(c, points.length * 8, r, 6))
    return c
  }

  // --- printed faces: one atlas for the boards, one for the labels ---
  const atlas = (W: number, H: number, draw: (c: CanvasRenderingContext2D) => void, m = {}) => {
    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    draw(canvas.getContext('2d')!)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -1, ...m })
    /** A flat quad facing up, showing one rectangle of the atlas. */
    const face = (w: number, d: number, x: number, y: number, z: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = new THREE.PlaneGeometry(w, d)
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (rx + uv.getX(i) * rw) / W, 1 - (ry + (1 - uv.getY(i)) * rh) / H)
      put(material, g.rotateX(-Math.PI / 2), x, y, z)
    }
    return face
  }
  const word = (c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = '#e9ebe8', font: string = fonts.mono, weight = 500) => {
    c.fillStyle = color
    c.font = `${weight} ${size}px ${font}`
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(text, x, y)
  }
  const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  }
  const silk = atlas(1600, 900, (c) => {
    const ground = (x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(x, y, w, h) }
    // Front end: perfboard at 1000 px per metre.
    ground(0, 0, 900, 340, '#237a55')
    for (let col = 0; col < 26; col++) for (let row = 0; row < 7; row++) {
      const x = 60 + col * 32, y = 62 + row * 36
      dot(c, x, y, 8, '#c7cdc4'); dot(c, x, y, 4, '#12251c')
    }
    for (let i = 0; i < 26; i++) for (const y of [24, 316]) word(c, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i], 60 + i * 32, y, 21)
    for (let i = 0; i < 7; i++) word(c, `0${7 - i}`, 24, 62 + i * 36, 19)
    // Converter breakout.
    ground(900, 0, 440, 340, '#1f6e52')
    c.strokeStyle = '#4f9a7c'; c.lineWidth = 4
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(1120 + (i - 4.5) * 17, 170 + s * 62); c.lineTo(1120 + (i - 4.5) * 40, 170 + s * 120); c.lineTo(1120 + (i - 4.5) * 40, 170 + s * 140); c.stroke()
    }
    for (let i = 0; i < 10; i++) { word(c, `${10 - i}`, 940 + i * 40, 57, 19); word(c, `${11 + i}`, 940 + i * 40, 284, 19) }
    word(c, 'SSOP20Pin', 1266, 170, 25); word(c, '0.65mm', 974, 170, 25)
    // ESP32-S3 and RV1103 boards, 1000 px per metre.
    for (const [x0, color] of [[0, '#1d3266'], [780, '#17191c']] as const) {
      ground(x0, 340, 780, 320, color)
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 3
      for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(x0 + 45 + i * 46, 385); c.lineTo(x0 + 45 + i * 46, 410 + (i % 3) * 18); c.lineTo(x0 + 70 + i * 44, 440 + (i % 4) * 22); c.stroke() }
      for (let i = 0; i < 17; i++) word(c, `${i + 1}`, x0 + 52 + i * 42, 392, 15)
    }
    word(c, 'ESP32-S3-Pico', 372, 592, 27)
    word(c, 'BOOT', 500, 444, 20); word(c, 'RESET', 500, 588, 20); word(c, 'PWR', 738, 420, 18)
    word(c, 'BOOT', 948, 424, 20)
    // Chip tops and the card.
    ground(0, 660, 200, 120, '#1c1d1e'); word(c, 'MCP6002', 100, 708, 34, '#b9bfbc'); dot(c, 30, 750, 9, '#5b605e')
    ground(200, 660, 200, 140, '#1c1d1e'); word(c, 'PCM', 300, 710, 40, '#b9bfbc'); word(c, '1803A', 300, 754, 40, '#b9bfbc')
    ground(400, 660, 200, 200, '#202223'); word(c, 'ESP32', 500, 740, 46, '#b9bfbc'); word(c, 'S3', 500, 792, 46, '#b9bfbc')
    ground(600, 660, 200, 200, '#202223'); word(c, 'Rockchip', 700, 735, 36, '#b9bfbc'); word(c, 'RV1103', 700, 790, 42, '#b9bfbc')
    ground(800, 660, 280, 220, '#8d9092'); ground(800, 660, 280, 90, '#a9342d')
    word(c, 'microSD', 940, 705, 40, '#fff', fonts.body, 600); word(c, '32 GB', 940, 820, 62, '#fff', fonts.body, 600)
  })
  const plates = atlas(1440, 540, (c) => {
    c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, 1440, 540)
    const text = [['Piezo sensor'], ['Analog front end', 'MCP6002'], ['Converter', 'PCM1803A, 48 kHz'], ['ESP32-S3'], ['RV1103, NPU'], ['Display']]
    text.forEach(([name, detail], i) => {
      const x = (i % 2) * 720 + 360, y = Math.floor(i / 2) * 180 + 90
      word(c, name, x, y - (detail ? 34 : 0), 72, '#101213', fonts.title, 600)
      if (detail) word(c, detail, x, y + 44, 56, '#2b2e30', fonts.body, 500)
    })
  }, { roughness: 0.9 })

  // --- stands ---
  const blob = kit.shadow(1, 1)
  const shadows: T.BufferGeometry[] = []
  const shadow = (w: number, d: number, x: number, z: number) => shadows.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, TOP + 0.002, z))
  const wedgeShape = (pts: [number, number][], width: number, x: number) => {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)))
    const g = new THREE.ExtrudeGeometry(s, { depth: width - 0.012, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 })
    still.add(mat.graphite, g.rotateY(Math.PI / 2).translate(x - width / 2 + 0.006, 0, 0))
  }
  const CZ = -0.08
  /** Puts a graphite wedge under a board of size w by d and returns the board's frame: x across, y out of its face, z down its slope. */
  const stand = (x: number, w: number, d: number) => {
    const s = Math.sin(TILT), c = Math.cos(TILT), y = TOP + 0.17 + (d / 2) * K * s
    const m = new THREE.Matrix4().makeTranslation(x, y, CZ).multiply(new THREE.Matrix4().makeRotationX(TILT)).scale(new THREE.Vector3(K, K, K))
    const under = (k: number): [number, number] => [CZ + k * d * K * c - 0.04 * s, y - k * d * K * s - 0.04 * c]
    const low = under(0.46), high = under(-0.42)
    wedgeShape([[low[0], TOP], low, high, [high[0], TOP]], w * 0.6, x)
    shadow(w, d * c + 0.3, x, CZ)
    frame = m
    // Brass standoffs and a screw head at each corner.
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const px = i * Math.min(w / 2 - 0.028, w * 0.3), pz = j * (d / 2 - 0.06)
      cyl(mat.brass, 0.014, 0.04, px, -0.02, pz, 8)
    }
    return m
  }
  /** A board with its holes and screws, seated in the current frame with its face at y = 0.022. */
  const pcb = (m: T.Material, w: number, d: number) => {
    soft(m, w, 0.022, d, 0, 0.011, 0, 0.004)
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const x = i * (w / 2 - 0.02), z = j * (d / 2 - 0.022)
      cyl(mat.brass, 0.014, 0.004, x, 0.024, z, 12)
      cyl(mat.dark, 0.007, 0.006, x, 0.025, z, 8)
    }
  }
  const at = (m: T.Matrix4, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray() as V

  // --- parts ---
  const header = (x0: number, pitch: number, n: number, z: number) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * pitch
      box(mat.carbon, pitch * 0.92, 0.014, 0.026, x, 0.029, z)
      box(mat.brass, 0.009, 0.036, 0.009, x, 0.05, z)
      cyl(mat.steel, 0.011, 0.006, x, 0.038, z, 6)
    }
  }
  const resistorPart = (x: number, z: number, bands: T.Material[]) => {
    const along = (m: T.Material, r: number, len: number, dx: number) => put(m, new THREE.CylinderGeometry(r, r, len, 12).rotateZ(Math.PI / 2), x + dx, 0.05, z)
    along(resistor, 0.017, 0.084, 0)
    for (const s of [-1, 1]) {
      along(resistor, 0.021, 0.024, s * 0.036)
      along(mat.steel, 0.004, 0.028, s * 0.062)
      cyl(mat.steel, 0.004, 0.028, x + s * 0.076, 0.036, z, 6)
    }
    bands.forEach((m, i) => along(m, i === 0 || i === bands.length - 1 ? 0.0222 : 0.0182, 0.008, -0.039 + (i * 0.078) / (bands.length - 1)))
  }
  const electrolytic = (x: number, z: number, r = 0.043) => {
    cyl(mat.carbon, r * 1.04, 0.012, x, 0.028, z, 24)
    cyl(mat.steel, r, 0.095, x, 0.08, z, 24)
    cyl(mat.paper, r * 0.88, 0.004, x, 0.129, z, 24)
    put(mat.wireRed, new THREE.CylinderGeometry(r * 0.89, r * 0.89, 0.005, 14, 1, false, -2.4, 1.7), x, 0.1295, z)
  }
  const connector = (x: number, z: number) => {
    soft(mat.paper, 0.075, 0.018, 0.14, x, 0.031, z)
    for (const s of [-1, 1]) { box(mat.paper, 0.016, 0.05, 0.14, x + s * 0.03, 0.062, z); box(mat.paper, 0.05, 0.05, 0.016, x, 0.062, z + s * 0.062) }
    for (const s of [-1, 1]) box(mat.steel, 0.012, 0.045, 0.012, x, 0.058, z + s * 0.025)
  }
  /** A chip with legs down two sides. `across` legs run along x. */
  const chip = (x: number, z: number, w: number, d: number, h: number, legs: number, legsAlongX: boolean) => {
    soft(mat.carbon, w, h, d, x, 0.03 + h / 2, z)
    for (let i = 0; i < legs; i++) for (const s of [-1, 1]) {
      const u = (i - (legs - 1) / 2) * ((legsAlongX ? w : d) * 0.9) / legs, pitch = ((legsAlongX ? w : d) * 0.45) / legs
      const out = (o: number): [number, number] => (legsAlongX ? [x + u, z + s * (d / 2 + o)] : [x + s * (w / 2 + o), z + u])
      const [sx, sz] = out(0.008), [fx, fz] = out(0.018)
      box(mat.steel, legsAlongX ? pitch : 0.018, 0.007, legsAlongX ? 0.018 : pitch, sx, 0.03 + h * 0.45, sz)
      box(mat.steel, legsAlongX ? pitch : 0.006, h * 0.5, legsAlongX ? 0.006 : pitch, legsAlongX ? sx : fx, 0.022 + h * 0.25, legsAlongX ? fz : sz)
    }
  }
  const passives = (spots: [number, number, boolean?][]) => {
    for (const [x, z, turned] of spots) {
      const w = turned ? 0.012 : 0.026, d = turned ? 0.026 : 0.012
      box(mat.steel, w, 0.008, d, x, 0.026, z)
      box(brown, turned ? w * 1.05 : w * 0.5, 0.0095, turned ? d * 0.5 : d * 1.05, x, 0.027, z)
    }
  }
  const usbC = (x: number, z: number) => {
    soft(mat.steel, 0.11, 0.048, 0.125, x, 0.046, z, 0.02)
    soft(mat.carbon, 0.004, 0.026, 0.1, x + Math.sign(x) * 0.0545, 0.046, z, 0.001)
    box(mat.steel, 0.008, 0.006, 0.07, x + Math.sign(x) * 0.054, 0.046, z)
  }
  const button = (x: number, z: number) => {
    soft(mat.steel, 0.052, 0.022, 0.042, x, 0.033, z)
    cyl(mat.paper, 0.012, 0.012, x, 0.048, z, 12)
  }

  // --- piezo disc, which can be nudged ---
  const DX = -2.56, R = 0.24
  const discFrame = stand(DX, R * 1.6, R * 2)
  const disc = new THREE.Group()
  disc.position.setFromMatrixPosition(discFrame)
  disc.scale.setScalar(K)
  group.add(disc)
  {
    const own = makeBin()
    bin = own
    frame = new THREE.Matrix4().makeRotationX(TILT)
    cyl(mat.brass, R, 0.018, 0, 0.01, 0, 56)
    put(mat.brass, new THREE.TorusGeometry(R - 0.008, 0.005, 6, 56).rotateX(Math.PI / 2), 0, 0.019, 0)
    cyl(ceramic, R * 0.68, 0.008, 0, 0.023, 0, 48)
    box(mat.wireRed, 0.13, 0.004, 0.19, -0.015, 0.029, -0.01)
    for (const [x, z] of [[0.1, 0.06], [0.155, 0.14]]) put(mat.steel, new THREE.SphereGeometry(0.018, 10, 6).scale(1, 0.55, 1), x, 0.029, z)
    for (const [m, pts] of [[mat.wireBlack, [[0.1, 0.035, 0.06], [0.03, 0.07, 0.19], [-0.08, 0.03, 0.23]]], [mat.wireRed, [[0.155, 0.035, 0.14], [0.06, 0.06, 0.22], [-0.08, 0.03, 0.23]]]] as [T.Material, V[]][])
      put(m, new THREE.TubeGeometry(curve(pts), 16, 0.005, 6))
    soft(mat.carbon, 0.07, 0.03, 0.04, -0.09, 0.033, 0.228)
    own.into(disc)
    bin = still
  }

  // --- analog front end ---
  const FX = -1.7
  const fe = stand(FX, 0.9, 0.34)
  pcb(mat.board, 0.9, 0.34)
  silk(0.892, 0.332, 0, 0.023, 0, 0, 0, 900, 340)
  connector(-0.385, -0.01)
  connector(0.15, 0.0)
  resistorPart(-0.26, -0.11, [brown, mat.wireBlack, mat.wireBlack, orange, brown])
  resistorPart(-0.13, -0.035, [brown, orange, mat.wireBlack, mat.wireBlack, brown])
  resistorPart(-0.11, 0.025, [brown, mat.wireBlack, mat.wireRed, mat.wireBlack])
  resistorPart(-0.05, 0.08, [brown, orange, mat.wireBlack, mat.wireYellow])
  resistorPart(-0.25, 0.115, [brown, mat.wireBlack, mat.wireBlack, orange, brown])
  electrolytic(-0.255, 0.01)
  electrolytic(0.265, -0.055)
  chip(0.015, -0.085, 0.135, 0.085, 0.045, 4, true)
  silk(0.125, 0.076, 0.015, 0.076, -0.085, 0, 660, 200, 120)
  cyl(mat.dark, 0.012, 0.002, -0.052, 0.0755, -0.085, 12)
  for (const [x, z] of [[-0.315, 0.05], [0.095, -0.04]]) {
    put(mat.amber, new THREE.CylinderGeometry(0.026, 0.026, 0.016, 16).rotateX(Math.PI / 2), x, 0.052, z)
  }

  // --- converter breakout ---
  const PX = -0.85
  const pcm = stand(PX, 0.44, 0.34)
  pcb(mat.board, 0.44, 0.34)
  silk(0.434, 0.334, 0, 0.023, 0, 900, 0, 440, 340)
  header(-0.18, 0.04, 10, -0.14)
  header(-0.18, 0.04, 10, 0.14)
  chip(0, 0, 0.17, 0.085, 0.03, 10, true)
  silk(0.11, 0.077, 0, 0.061, 0, 200, 660, 200, 140)
  passives([[-0.13, 0.05, true], [-0.13, -0.04], [0.13, 0.05], [0.13, -0.04, true]])

  // --- ESP32-S3 ---
  const EX = -0.04
  const esp = stand(EX, 0.78, 0.32)
  pcb(blue, 0.78, 0.32)
  silk(0.772, 0.312, 0, 0.023, 0, 0, 340, 780, 320)
  header(-0.34, 0.042, 17, -0.133)
  header(-0.34, 0.042, 17, 0.133)
  usbC(0.36, 0)
  const qfn = frame.clone()
  frame = qfn.clone().multiply(new THREE.Matrix4().makeTranslation(-0.12, 0, 0.005)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4))
  soft(mat.carbon, 0.13, 0.024, 0.13, 0, 0.034, 0)
  silk(0.11, 0.11, 0, 0.047, 0, 400, 660, 200, 200)
  frame = qfn
  soft(mat.steel, 0.07, 0.022, 0.05, -0.02, 0.033, 0.055)
  chip(0.075, -0.005, 0.06, 0.075, 0.022, 4, false)
  chip(0.2, 0.045, 0.05, 0.05, 0.016, 4, false)
  button(0.11, -0.065); button(0.11, 0.065)
  soft(mat.paper, 0.028, 0.016, 0.075, -0.34, 0.03, -0.01)
  box(mat.wireRed, 0.029, 0.017, 0.03, -0.34, 0.031, -0.01)
  box(mat.amber, 0.024, 0.014, 0.016, 0.345, 0.03, -0.096)
  passives([...Array.from({ length: 5 }, (_, i): [number, number, boolean] => [-0.31 + i * 0.026, 0.07 + (i % 2) * 0.012, true]),
    ...Array.from({ length: 5 }, (_, i): [number, number] => [-0.27, -0.01 + i * 0.022]),
    ...Array.from({ length: 6 }, (_, i): [number, number, boolean] => [0.16 + i * 0.022, -0.04, true]), [0.0, -0.05], [0.03, -0.072], [-0.02, -0.02, true], [0.23, -0.01]])

  // --- RV1103 ---
  const VX = 0.84
  const rv = stand(VX, 0.78, 0.32)
  pcb(mat.carbon, 0.78, 0.32)
  silk(0.772, 0.312, 0, 0.023, 0, 780, 340, 780, 320)
  header(-0.34, 0.042, 17, -0.133)
  header(-0.34, 0.042, 17, 0.133)
  usbC(-0.36, 0)
  button(-0.17, -0.065)
  soft(mat.steel, 0.17, 0.02, 0.17, -0.09, 0.032, 0.012, 0.004) // card holder
  soft(mat.dark, 0.13, 0.014, 0.15, -0.15, 0.046, 0.012, 0.004)
  silk(0.12, 0.14, -0.15, 0.054, 0.012, 800, 660, 280, 220)
  box(mat.dark, 0.012, 0.003, 0.14, -0.025, 0.043, 0.012)
  soft(mat.carbon, 0.15, 0.028, 0.15, 0.17, 0.036, 0.002)
  silk(0.13, 0.13, 0.17, 0.051, 0.002, 600, 660, 200, 200)
  soft(mat.paper, 0.03, 0.022, 0.17, 0.33, 0.033, 0)
  box(mat.carbon, 0.012, 0.024, 0.16, 0.347, 0.034, 0)
  for (let i = 0; i < 12; i++) box(mat.brass, 0.014, 0.004, 0.006, 0.308, 0.026, -0.066 + i * 0.012)
  passives([...Array.from({ length: 7 }, (_, i): [number, number, boolean] => [0.07 + i * 0.033, -0.093, true]),
    ...Array.from({ length: 7 }, (_, i): [number, number, boolean] => [0.07 + i * 0.033, 0.095, true]),
    ...Array.from({ length: 6 }, (_, i): [number, number] => [0.043, -0.06 + i * 0.022]), [-0.27, -0.06], [-0.27, 0.06], [-0.24, 0.05, true], [-0.24, -0.03, true], [0.275, -0.05], [0.275, 0.05]])

  // --- OLED ---
  const OX = 1.57
  const oled = stand(OX, 0.46, 0.46)
  pcb(mat.carbon, 0.46, 0.46)
  header(-0.063, 0.042, 4, -0.195)
  soft(mat.dark, 0.44, 0.012, 0.3, 0, 0.028, 0.005, 0.003)
  soft(mat.carbon, 0.43, 0.01, 0.27, 0, 0.038, -0.005, 0.003)
  box(orange, 0.2, 0.003, 0.05, 0, 0.024, 0.18)
  for (let i = 0; i < 14; i++) box(mat.brass, 0.006, 0.003, 0.035, -0.078 + i * 0.012, 0.0265, 0.178)

  let now = 0, until = 0, clear = -9, from = 0
  const disturbed: [number, number][] = []
  const oledState = () => {
    if (now < clear) return 'REJECTED'
    const e = (now - clear - 2) % 34
    return now - clear < 2 || e > 30 ? 'READY' : `${e.toFixed(1)}/30s`
  }
  let shown = ''
  const screen = kit.panel(0.39, 0.23, 1000, (c, W, H) => {
    const s = oledState()
    shown = s
    c.fillStyle = '#050708'; c.fillRect(0, 0, W, H)
    const lit = '#bfeaff', head = s === 'READY' || s === 'REJECTED' ? s : 'REC'
    word(c, head, W / 2 + 8, H * 0.34, head === 'REJECTED' ? 62 : 92, lit, fonts.body, 700)
    word(c, head === 'REJECTED' ? 'signal not usable' : head === 'READY' ? '0.0/30s' : s, W / 2 + 12, H * 0.66, head === 'REJECTED' ? 36 : 46, lit)
    c.strokeStyle = lit; c.lineWidth = 3
    c.strokeRect(34, H - 34, W - 48, 17)
    c.strokeRect(10, 14, 12, H - 31)
    if (head === 'REC') { c.fillStyle = lit; c.fillRect(37, H - 31, (W - 54) * (parseFloat(s) / 30), 11); c.fillRect(13, H * 0.45, 6, H * 0.45) }
  })
  screen.mesh.applyMatrix4(oled.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0445, -0.01)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)))
  group.add(screen.mesh)

  // --- cables, in the colours of the real build ---
  frame = new THREE.Matrix4()
  const floor = TOP + 0.012
  /** From one board edge, down to the bench, along it and up into the next. */
  const run = (m: T.Material, a: V, b: V, z: number, r = 0.009) => wire(m, [a, [a[0] + 0.05, a[1] - 0.012, a[2] + 0.07], [a[0] + 0.1, floor, z], [(a[0] + b[0]) / 2, floor, z + 0.04], [b[0] - 0.1, floor, z], [b[0] - 0.05, b[1] - 0.012, b[2] + 0.07], b], r)
  // Piezo: a black screened cable, split into red and yellow leads at the board.
  const split: V = [-2.24, TOP + 0.02, 0.3]
  const lead = wire(mat.wireBlack, [at(discFrame, -0.09, 0.033, 0.24), [-2.7, TOP + 0.04, 0.22], [-2.72, floor, 0.33], [-2.56, floor, 0.42], [-2.38, floor, 0.36], split], 0.013)
  soft(mat.wireRed, 0.085, 0.036, 0.036, split[0] + 0.03, split[1], split[2], 0.014)
  for (const [m, dz] of [[mat.wireRed, -0.025], [mat.wireYellow, 0.025]] as const) {
    const end = at(fe, -0.385, 0.08, -0.01 + dz)
    wire(m, [[split[0] + 0.06, split[1], split[2] + dz / 3], [-2.12, floor + 0.03, 0.18 + dz], [end[0] - 0.09, end[1] + 0.03, end[2] + 0.07], [end[0] - 0.02, end[1] + 0.035, end[2] + 0.01], end])
  }
  const link = (from: T.Matrix4, x0: number, to: T.Matrix4, x1: number, lines: [T.Material, number][]) =>
    lines.map(([m, k]) => run(m, at(from, x0, 0.05, k * 0.035 + 0.04), at(to, x1, 0.05, k * 0.035 + 0.04), 0.2 + k * 0.055))
  const out = at(fe, 0.15, 0.085, 0.02)
  const a1 = wire(mat.wireYellow, [out, [out[0] + 0.06, out[1] + 0.07, out[2] + 0.07], [FX + 0.44, floor + 0.04, 0.24], [FX + 0.56, floor, 0.27], at(pcm, -0.27, 0.01, 0.1), at(pcm, -0.18, 0.06, 0.14)])
  const gnd = at(fe, 0.15, 0.085, -0.025)
  wire(mat.wireBlack, [gnd, [gnd[0] + 0.1, gnd[1] + 0.06, gnd[2] + 0.06], [FX + 0.5, floor + 0.05, 0.13], [FX + 0.63, floor, 0.16], at(pcm, -0.24, 0.03, 0.02), at(pcm, -0.18, 0.06, -0.14)])
  const [i2s] = link(pcm, 0.19, esp, -0.34, [[mat.wireRed, 2], [mat.wireRed, 1], [mat.wireRed, 0], [mat.wireBlack, -1]])
  const [uart] = link(esp, 0.34, rv, -0.34, [[mat.wireYellow, 2], [mat.wireRed, 0], [mat.wireBlack, -1]])
  link(rv, 0.35, oled, -0.2, [[mat.wireYellow, 1], [mat.wireRed, 0], [mat.wireBlack, -1]])

  // --- labels ---
  ;[-2.52, FX, PX - 0.02, EX, VX - 0.01, OX + 0.04].forEach((x, i) => {
    const w = i % 5 ? 0.76 : 0.6, h = 0.175, lean = 0.95
    frame = new THREE.Matrix4().makeTranslation(x, TOP + (h / 2) * Math.sin(lean) + 0.006, 0.64).multiply(new THREE.Matrix4().makeRotationX(lean))
    soft(mat.graphite, w + 0.012, 0.012, h + 0.012, 0, 0, 0, 0.003)
    plates(w, h, 0, 0.0075, 0, (i % 2) * 720 + 360 - w * 500, Math.floor(i / 2) * 180, w * 1000, 180)
    frame = new THREE.Matrix4()
    box(mat.graphite, 0.34, 0.055, 0.03, x, TOP + 0.028, 0.59)
    shadow(w + 0.2, 0.3, x, 0.62)
  })

  // --- the wall screen ---
  const SW = 5.2, SH = 1.9, SY = 2.35, SZ = -3.3
  soft(mat.graphite, SW + 0.07, SH + 0.07, 0.05, 0, SY, SZ - 0.028, 0.012)
  for (const x of [-1.8, 1.8]) box(mat.dark, 0.3, 1.2, 0.05, x, SY, SZ - 0.075)
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(SW * 1.3, SH * 1.5), new THREE.MeshBasicMaterial({ map: (blob.material as T.MeshBasicMaterial).map, transparent: true, depthWrite: false, opacity: 0.45 }))
  haze.position.set(0, SY - 0.1, -3.39)
  group.add(haze)

  const isNoise = (s: number) => disturbed.some(([a, b]) => s >= a && s < b)
  const mod = (s: number) => s - Math.floor(s / RR) * RR
  const signal = (s: number) => {
    const clean = heart(mod(s), RR) + noise(s) * 0.03
    return isNoise(s) ? clean * 0.5 + noise(s * 0.8 + 7) * 0.85 + Math.sin(s * 17) * 0.3 : clean
  }
  // The background is painted once. Everything that scrolls is geometry, because repainting and uploading a picture this
  // size on every step costs more than the rest of the hall put together.
  type C2 = CanvasRenderingContext2D
  const text = (c: C2, s: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = 'left', font: string = fonts.body, weight = 500) => {
    c.fillStyle = color; c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'
    c.fillText(s, x, y)
  }
  const PW = 1600, L0 = 36, R0 = PW - 36, SPEED = 300
  const cell: Record<string, string> = { S1: CORAL, S2: SAGE, systole: '#7a817e', diastole: '#3b4040' }
  const wall = kit.panel(SW, SH, PW / SW, (c, W, H) => {
    c.fillStyle = '#121414'; c.fillRect(0, 0, W, H)
    text(c, 'Heart sound, judged beat by beat', 36, 48, 38, INK, 'left', fonts.title, 600)
    text(c, 'Simulated signal', R0, 48, 32, MUTED, 'right')
    c.fillStyle = MUTED; c.fillRect(R0, 88, 2, 394)
    let lx = 36
    for (const [name, color] of [['S1', CORAL], ['Systole', cell.systole], ['S2', SAGE], ['Diastole', cell.diastole], ['Noise', '']]) {
      if (color) { c.fillStyle = color; c.fillRect(lx, 525, 34, 30) } else {
        c.save(); c.beginPath(); c.rect(lx, 525, 34, 30); c.clip()
        c.fillStyle = '#2b2f2f'; c.fillRect(lx, 525, 34, 30)
        c.strokeStyle = AMBER; c.lineWidth = 4
        for (let i = lx - 12; i < lx + 40; i += 10) { c.beginPath(); c.moveTo(i, 555); c.lineTo(i + 9, 525); c.stroke() }
        c.restore()
      }
      text(c, name, lx + 48, 541, 32, MUTED)
      lx += 48 + c.measureText(name).width + 50
    }
    text(c, 'One label every 20 ms', R0, 541, 32, MUTED, 'right')
  })
  // Laid out in the same pixels as the background: x to the right, y down.
  const trace = new THREE.Group()
  trace.scale.set(SW / PW, -SW / PW, 1)
  trace.position.set(-SW / 2, SY + SH / 2, SZ)
  group.add(trace)
  /** Four-cornered patches, rewritten in place whenever the trace moves. */
  const patches = (max: number, z: number, material: T.MeshBasicMaterial) => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(max * 12), extra = new Float32Array(max * (material.map ? 8 : 12))
    for (let i = 2; i < pos.length; i += 3) pos[i] = z
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute(material.map ? 'uv' : 'color', new THREE.BufferAttribute(extra, material.map ? 2 : 3).setUsage(THREE.DynamicDrawUsage))
    g.setIndex(Array.from({ length: max }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat())
    const m = new THREE.Mesh(g, material)
    m.frustumCulled = false
    trace.add(m)
    let n = 0
    const put = (...xy: number[]) => { for (let k = 0; k < 4; k++) { pos[n * 12 + k * 3] = xy[k * 2]; pos[n * 12 + k * 3 + 1] = xy[k * 2 + 1] } }
    return {
      start() { n = 0 },
      /** Corners in order around the patch, one flat colour. */
      flat(c: T.Color, ...xy: number[]) { if (n < max) { put(...xy); for (let k = 0; k < 4; k++) c.toArray(extra, n * 12 + k * 3); n++ } },
      /** An upright piece of the picture atlas, from u0 to u1. */
      picture(x0: number, x1: number, y0: number, y1: number, u0: number, u1: number) {
        if (n < max) { put(x0, y0, x1, y0, x1, y1, x0, y1); extra.set([u0, 1, u1, 1, u1, 0, u0, 0], n * 8); n++ }
      },
      finish() { g.setDrawRange(0, n * 6); for (const a of Object.values(g.attributes)) (a as T.BufferAttribute).needsUpdate = true },
    }
  }
  // The frame round each beat, in its three states: still arriving, usable, rejected.
  const BW = RR * SPEED, TILE = Math.ceil(BW)
  const frames = document.createElement('canvas')
  frames.width = TILE * 3; frames.height = 410
  for (let k = 0; k < 3; k++) {
    const c = frames.getContext('2d')!, x = k * TILE
    c.strokeStyle = ['#3b4040', '#4f6a5c', AMBER][k]; c.lineWidth = 3
    c.beginPath(); c.roundRect(x + 4, 8, TILE - 8, 394, 10); c.stroke()
    if (k === 2) { c.fillStyle = 'rgba(230,171,66,.1)'; c.fill() }
    if (k) text(c, k === 2 ? 'Rejected' : 'Usable', x + TILE / 2, 40, 34, k === 2 ? AMBER : SAGE, 'center', fonts.body, 600)
  }
  const framesMap = new THREE.CanvasTexture(frames)
  framesMap.colorSpace = THREE.SRGBColorSpace
  framesMap.anisotropy = 8
  // Panels are pulled towards the viewer by an amount that grows with the viewing angle, so these must be pulled further.
  const above = (k: number) => ({ toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 - k, polygonOffsetUnits: -k * 4 })
  const plain = (k: number) => new THREE.MeshBasicMaterial({ vertexColors: true, ...above(k) })
  const boxes = patches(12, 0.002, new THREE.MeshBasicMaterial({ map: framesMap, transparent: true, depthWrite: false, ...above(1) }))
  const cells = patches(520, 0.004, plain(2)), line = patches(800, 0.006, plain(3))
  const tint = Object.fromEntries(Object.entries({ ...cell, amber: AMBER, back: '#2b2f2f' }).map(([k, v]) => [k, new THREE.Color(v)]))
  const scroll = () => {
    const x = (s: number) => R0 - (now - s) * SPEED, t0 = now - (R0 - L0) / SPEED, fit = (v: number) => Math.max(L0, Math.min(R0, v))
    boxes.start()
    for (let k = Math.floor(t0 / RR); k * RR < now; k++) {
      const a = x(k * RR), l = fit(a), r = fit(a + BW)
      const state = (k + 1) * RR > now ? 0 : disturbed.some(([p, q]) => p < (k + 1) * RR && q > k * RR) ? 2 : 1
      boxes.picture(l, r, 80, 490, (state + (l - a) / BW) / 3, (state + (r - a) / BW) / 3)
    }
    boxes.finish()
    // One cell for every 20 ms, the step the model labels at.
    cells.start()
    for (let i = Math.floor(t0 * 50); i < now * 50 - 1; i++) {
      const s = (i + 0.5) / 50, a = x(i / 50), l = fit(a), r = fit(a + 5), bad = isNoise(s)
      cells.flat(bad ? tint.back : tint[labelAt(mod(s), RR)], l, 420, r, 420, r, 466, l, 466)
      if (bad && i % 2 === 0) cells.flat(tint.amber, fit(a + 14), 420, fit(a + 18), 420, fit(a + 4), 466, fit(a), 466)
    }
    cells.finish()
    line.start()
    let px = 0, py = 0, nx = 0, ny = 0, begun = false
    for (let i = Math.ceil(t0 * 150); i <= now * 150; i++) {
      const cx = x(i / 150), cy = 275 - Math.max(-1.25, Math.min(1.25, signal(i / 150))) * 108
      if (begun) {
        // Each piece starts on the edge where the last one ended, so sharp peaks have no gaps.
        const d = Math.hypot(cx - px, cy - py) || 1, mx = (-(cy - py) / d) * 2.2, my = ((cx - px) / d) * 2.2
        if (!nx && !ny) { nx = mx; ny = my }
        line.flat(tint.S1, px + nx, py + ny, cx + mx, cy + my, cx - mx, cy - my, px - nx, py - ny)
        nx = mx; ny = my
      }
      px = cx; py = cy; begun = true
    }
    line.finish()
  }
  scroll()
  wall.mesh.position.set(0, SY, SZ)
  group.add(wall.mesh)

  still.into(group)
  group.add(new THREE.Mesh(mergeGeometries(shadows), blob.material))

  // --- pulses travelling along the signal path ---
  const path = [lead, a1, i2s, uart]
  const legs = path.map((c) => ({ c, len: c.getLength() }))
  const GAP = 0.3, total = legs.reduce((a, l) => a + l.len + GAP, -GAP), TRAVEL = 1.7
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.027, 10, 8), kit.glow('#ffbf45'), 6)
  dots.frustumCulled = false
  group.add(dots)
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3()
  const beat = (k: number) => [k * RR + 0.12, k * RR + 0.12 + 0.33 * Math.sqrt(RR)]
  const movePulses = () => {
    let n = 0
    const k0 = Math.floor(now / RR)
    for (let k = k0; k > k0 - 3; k--) for (const e of beat(k)) {
      let d = ((now - e) / TRAVEL) * total
      if (d < 0 || d > total || n >= 6 || isNoise(e)) continue
      for (const l of legs) {
        if (d <= l.len) { l.c.getPointAt(d / l.len, p); dots.setMatrixAt(n++, m4.makeTranslation(p.x, p.y + 0.004, p.z)); break }
        d -= l.len + GAP
        if (d < 0) break
      }
    }
    dots.count = n
    dots.instanceMatrix.needsUpdate = true
  }
  movePulses()
  const discAt = disc.position.clone()
  let painted = -1, dirty = false

  const ex: Exhibit = {
    group,
    update(_dt, t, near) {
      const before = now
      now = t
      if (near && t > before && !isNoise(t)) {
        const passed = (e: number) => Math.floor((t - e) / RR) > Math.floor((before - e) / RR)
        const [lub, dub] = beat(0)
        if (passed(lub)) ex.sound?.('lub')
        if (passed(dub)) ex.sound?.('dub')
      }
      const shake = t < until ? Math.min(1, (until - t) * 3) : 0
      disc.position.set(discAt.x + Math.sin((t - from) * 31) * 0.022 * shake, discAt.y + Math.abs(Math.sin((t - from) * 23)) * 0.012 * shake, discAt.z)
      disc.rotation.z = Math.sin((t - from) * 19) * 0.07 * shake
      movePulses()
      if (dirty || t !== before) {
        while (disturbed.length && disturbed[0][1] < t - 7) disturbed.shift()
        scroll()
      }
      if (dirty || Math.abs(t - painted) >= 0.1) {
        painted = t
        dirty = false
        if (oledState() !== shown) screen.paint()
      }
    },
    action: {
      label: () => (now < until ? 'Hold it still' : 'Move the sensor'),
      run() {
        const last = disturbed[disturbed.length - 1]
        if (now < until) {
          until = last[1] = now
        } else {
          // About two beats of noise.
          from = now
          until = now + 1.7
          disturbed.push([now, until])
          ex.sound?.('click')
        }
        clear = Math.ceil(until / RR) * RR + 0.15
        dirty = true
      },
    },
    status: () => (now < until ? 'The sensor is moving. The simulated beats are noisy and are rejected.' : now < clear ? 'Sensor still again. The last noisy beat is rejected.' : 'Simulated beats are usable.'),
  }
  return ex
}
export default build
