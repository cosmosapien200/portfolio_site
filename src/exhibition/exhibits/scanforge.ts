import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Build, Exhibit, Kit } from '../kit'

const TAU = Math.PI * 2, STEP = TAU / 72
const PERIOD = 0.45, TURN = 0.18, SHOOT = 0.24, NEXT = 0.38
// Outside of the mug from the middle of the base, over the rim, and down the inside.
const PROFILE: [number, number][] = [[0, 0.012], [0.135, 0.012], [0.148, 0], [0.172, 0], [0.186, 0.012], [0.19, 0.04], [0.19, 0.46], [0.187, 0.475], [0.178, 0.482], [0.17, 0.482], [0.161, 0.476], [0.158, 0.462], [0.158, 0.06], [0.148, 0.046], [0.12, 0.042], [0, 0.042]]
const HANDLE = { x: 0.182, y: 0.25, R: 0.112, r: 0.031, arc: Math.PI * 1.12 }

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
  const add = <T extends InstanceType<typeof THREE.Object3D>>(o: T, to: InstanceType<typeof THREE.Object3D> = group) => (to.add(o), o)
  const rounded = (w: number, h: number, d: number, r: number, m: InstanceType<typeof THREE.Material>, x = 0, y = 0, z = 0) =>
    mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z)

  // --- turntable base ---
  add(shadow(1.25, 1.25, 0, 0.802))
  const drum = new THREE.LatheGeometry([[0, 0.815], [0.43, 0.815], [0.445, 0.828], [0.445, 0.915], [0.43, 0.928], [0, 0.928]].map(([x, y]) => new THREE.Vector2(x, y)), 72)
  add(mesh(drum.toNonIndexed(), mat.graphite)).geometry.computeVertexNormals()
  for (const a of [0.8, 2.35, 3.93, 5.5]) add(cylinder(0.035, 0.016, mat.carbon, Math.sin(a) * 0.36, 0.808, Math.cos(a) * 0.36, 20))
  add(cylinder(0.11, 0.014, mat.steel, 0, 0.933, 0))

  // Stepper motor on a bracket, front right.
  const motor = add(new THREE.Group())
  motor.rotation.y = 1.12
  add(box(0.15, 0.012, 0.06, mat.dark, 0, 0.806, 0.475), motor)
  add(rounded(0.13, 0.085, 0.085, 0.012, mat.carbon, 0, 0.855, 0.485), motor)
  for (const s of [-1, 1]) add(rounded(0.018, 0.09, 0.09, 0.006, mat.steel, s * 0.072, 0.857, 0.485), motor)
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const screw = add(cylinder(0.008, 0.008, mat.dark, s * 0.084, 0.857 + t * 0.03, 0.485 + s * t * 0.028, 10), motor)
    screw.rotation.z = Math.PI / 2
  }
  add(box(0.04, 0.022, 0.012, mat.paper, 0, 0.852, 0.532), motor)

  // ESP32 board screwed to the drum, front left.
  const board = add(new THREE.Group())
  board.rotation.y = -1.12
  board.position.set(Math.sin(-1.12) * 0.042, 0, Math.cos(-1.12) * 0.042)
  for (const x of [-0.1, 0.1]) add(box(0.016, 0.05, 0.05, mat.dark, x, 0.87, 0.43), board)
  add(rounded(0.24, 0.1, 0.01, 0.004, mat.carbon, 0, 0.87, 0.457), board)
  add(box(0.085, 0.072, 0.014, mat.steel, -0.045, 0.87, 0.468), board)
  add(box(0.014, 0.072, 0.004, mat.dark, -0.098, 0.87, 0.463), board)
  add(box(0.03, 0.038, 0.022, mat.steel, 0.108, 0.87, 0.47), board)
  for (const [x, y] of [[0.035, 0.885], [0.06, 0.857], [0.07, 0.89]]) add(box(0.018, 0.012, 0.008, mat.carbon, x, y, 0.466), board)
  add(mesh(new THREE.SphereGeometry(0.005, 8, 6), glow(colors.amber), 0.04, 0.852, 0.466), board)
  const pins = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.007, 0.007, 0.012), mat.brass, 30), board)
  const m = new THREE.Matrix4()
  for (let i = 0; i < 30; i++) pins.setMatrixAt(i, m.makeTranslation(-0.096 + (i % 15) * 0.0134, i < 15 ? 0.828 : 0.912, 0.468))

  const around = (a: number, r: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r]
  for (const [i, c] of [mat.wireRed, mat.wireYellow, mat.sage, mat.wireBlack].entries())
    add(cable([around(-0.96, 0.47, 0.828 + i * 0.001), around(-0.6, 0.485, 0.808 + i * 0.002), around(0.2, 0.47 + i * 0.012, 0.807), around(0.9, 0.52, 0.825), around(1.12, 0.535, 0.85)], 0.0045, c))
  add(cylinder(0.02, 0.05, mat.carbon, 0, 0.855, -0.455, 14)).rotation.x = Math.PI / 2
  add(cable([[0, 0.855, -0.47], [0.02, 0.815, -0.57], [0.03, 0.811, -0.7], [0.03, 0.79, -0.765], [0.04, 0.45, -0.775], [0.06, 0.02, -0.79], [0.3, 0.012, -0.95]], 0.012, mat.wireBlack))

  // --- turning top, ticks and mug ---
  const table = add(new THREE.Group())
  const top = new THREE.LatheGeometry([[0, 0.94], [0.51, 0.94], [0.525, 0.95], [0.525, 0.968], [0.516, 0.976], [0, 0.976]].map(([x, y]) => new THREE.Vector2(x, y)), 96)
  add(mesh(top.toNonIndexed(), mat.mist), table).geometry.computeVertexNormals()
  const ticks = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.002, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 72), table)
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3()
  for (let n = 0; n < 72; n++) {
    // Tick n faces the phone when photo n is taken.
    const a = -n * STEP, len = n % 6 === 0 ? 0.085 : 0.05
    m.compose(at.set(...around(a, 0.505 - len / 2, 0.977)), q.setFromAxisAngle(up, a), size.set(n % 6 === 0 ? 1.5 : 1, 1, len))
    ticks.setMatrixAt(n, m)
  }
  const grey = new THREE.Color('#4a5053'), amber = new THREE.Color('#d98a10')

  const glaze = new THREE.MeshStandardMaterial({ color: '#c04a39', roughness: 0.26, metalness: 0.02 })
  const body = new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 72)
  const handle = new THREE.TorusGeometry(HANDLE.R, HANDLE.r, 18, 48, HANDLE.arc)
  handle.rotateZ(-HANDLE.arc / 2).scale(1, 1.06, 1.15).translate(HANDLE.x, HANDLE.y, 0)
  add(mesh(mergeGeometries([body, handle]), glaze, 0, 0.977, 0), table)
  add(shadow(0.56, 0.56, 0, 0.9775, 0, 0.8), table)

  // --- phone on the post ---
  add(shadow(0.3, 0.24, 0, 0.901, 1.475, 0.7))
  add(rounded(0.18, 0.016, 0.1, 0.004, mat.carbon, 0, 0.908, 1.475))
  add(cylinder(0.018, 0.05, mat.steel, 0, 0.935, 1.462, 16))
  const phone = add(new THREE.Group())
  phone.position.set(0, 1.078, 1.48)
  phone.rotation.x = -0.24
  add(rounded(0.46, 0.235, 0.026, 0.012, mat.carbon), phone)
  add(box(0.09, 0.15, 0.012, mat.dark, 0, -0.04, -0.019), phone)
  for (const y of [-0.124, 0.124]) {
    add(rounded(0.07, 0.016, 0.05, 0.005, mat.dark, 0, y, -0.004), phone)
    add(box(0.07, 0.026, 0.006, mat.dark, 0, y - Math.sign(y) * 0.008, 0.017), phone)
  }
  add(rounded(0.1, 0.095, 0.01, 0.004, mat.graphite, 0.15, 0.052, -0.016), phone)
  for (const [x, y] of [[0.128, 0.072], [0.128, 0.032], [0.17, 0.072]]) {
    add(cylinder(0.017, 0.008, mat.steel, x, y, -0.023, 20), phone).rotation.x = Math.PI / 2
    add(cylinder(0.011, 0.01, mat.carbon, x, y, -0.025, 16), phone).rotation.x = Math.PI / 2
  }
  add(cylinder(0.009, 0.006, mat.paper, 0.17, 0.034, -0.022, 14), phone).rotation.x = Math.PI / 2
  const flash = add(mesh(new THREE.CircleGeometry(0.016, 20), glow('#ffffff'), 0.17, 0.034, -0.0262), phone)
  flash.rotation.y = Math.PI
  flash.visible = false

  let elapsed = 0, events = 0, shots = 0, angle = 0, running = false, started = false, flashFor = 0
  const log: [string, string][] = []

  const view = panel(0.43, 0.208, 1500, (c, W, H) => {
    c.fillStyle = '#121414'; c.fillRect(0, 0, W, H)
    // The mug as the camera sees it: the handle swings round with the table.
    const cx = W * 0.3, w = W * 0.2, h = H * 0.56, y = H * 0.2
    const hx = Math.cos(angle), front = Math.sin(-angle) > 0
    const grip = () => {
      if (Math.abs(hx) < 0.04) return
      c.strokeStyle = front ? '#d96552' : '#96382c'; c.lineWidth = H * 0.055
      c.beginPath(); c.ellipse(cx + hx * w * 0.5, y + h * 0.48, Math.abs(hx) * w * 0.34, h * 0.26, 0, -Math.PI / 2, Math.PI / 2, hx < 0); c.stroke()
    }
    c.fillStyle = '#343a3c'; c.beginPath(); c.ellipse(cx, y + h + H * 0.02, w * 1.05, H * 0.075, 0, 0, TAU); c.fill()
    if (!front) grip()
    c.fillStyle = '#c04a39'; c.beginPath(); c.roundRect(cx - w / 2, y, w, h, [0, 0, w * 0.14, w * 0.14]); c.fill()
    c.beginPath(); c.ellipse(cx, y, w / 2, H * 0.055, 0, 0, TAU); c.fillStyle = '#d96552'; c.fill()
    c.beginPath(); c.ellipse(cx, y + 2, w * 0.41, H * 0.038, 0, 0, TAU); c.fillStyle = '#7c2a20'; c.fill()
    if (front) grip()
    c.fillStyle = '#ebedea'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'
    c.font = `500 ${H * 0.185}px ${fonts.mono}`
    c.fillText(`${shots} / 72`, W * 0.94, H * 0.42)
    c.font = `400 ${H * 0.13}px ${fonts.body}`; c.fillStyle = '#a1a8a5'
    c.fillText('photos', W * 0.94, H * 0.58)
    c.font = `500 ${H * 0.15}px ${fonts.mono}`; c.fillStyle = '#e6ab42'
    c.fillText(log.at(-1)?.[1] ?? 'Ready', W * 0.94, H * 0.84)
    c.strokeStyle = '#6d7476'; c.lineWidth = 3
    for (const [px, py, dx, dy] of [[0.05, 0.07, 1, 1], [0.55, 0.07, -1, 1], [0.05, 0.93, 1, -1], [0.55, 0.93, -1, -1]]) {
      c.beginPath(); c.moveTo(W * px, H * py + dy * 22); c.lineTo(W * px, H * py); c.lineTo(W * px + dx * 22, H * py); c.stroke()
    }
  })
  view.mesh.position.z = 0.0136
  add(view.mesh, phone)

  // --- wall screen: message log and point cloud ---
  add(rounded(3.68, 2.18, 0.045, 0.012, mat.graphite, 0.9, 1.95, -3.38))
  const wall = panel(3.6, 2.1, 400, (c, W, H) => {
    c.fillStyle = '#121414'; c.fillRect(0, 0, W, H)
    c.textBaseline = 'alphabetic'
    c.fillStyle = '#ebedea'; c.font = `400 34px ${fonts.body}`
    c.fillText('A simulation of the turntable, using the real app’s messages.', 56, 78)
    c.fillStyle = '#343a3c'; c.fillRect(56, 108, W - 112, 2)
    c.font = `400 40px ${fonts.mono}`
    log.slice(-7).forEach(([from, text], i, all) => {
      const y = 190 + i * 62
      c.globalAlpha = 0.35 + 0.65 * ((i + 1) / all.length)
      c.fillStyle = '#a1a8a5'; c.fillText(from, 56, y)
      c.fillStyle = from === 'app' ? '#ebedea' : '#e6ab42'; c.fillText(text, 210, y)
    })
    c.globalAlpha = 1
    if (!log.length) { c.fillStyle = '#a1a8a5'; c.fillText('Waiting for START', 56, 190) }
    c.textAlign = 'right'
    c.fillStyle = '#ebedea'; c.font = `500 76px ${fonts.mono}`
    c.fillText(`${shots} / 72`, W - 56, 200)
    c.fillStyle = '#a1a8a5'; c.font = `400 32px ${fonts.body}`
    c.fillText(shots === 72 ? 'Scan finished' : 'photos taken', W - 56, 248)
    c.fillText('Simulated point cloud', W - 56, H - 48)
    c.textAlign = 'left'
  })
  wall.mesh.position.set(0.9, 1.95, -3.355)
  add(wall.mesh)

  // Points on the mug's surface, sorted by the photo that first sees them.
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pts: { p: number[]; c: number; k: number }[] = []
  const put = (x: number, y: number, z: number, az: number, light: number) => {
    // A photo covers 35 degrees either side of straight ahead.
    const d = (((-az - 7 * STEP) % TAU) + TAU) % TAU
    const k = d > TAU - 14 * STEP ? 1 : Math.max(1, Math.ceil(d / STEP))
    pts.push({ p: [x, y, z], c: light * (0.82 + rand() * 0.36), k })
  }
  const segs = PROFILE.slice(1).map(([r, y], i) => {
    const [r0, y0] = PROFILE[i]
    return { r0, y0, r, y, area: ((r + r0) / 2) * Math.hypot(r - r0, y - y0) }
  })
  const total = segs.reduce((a, s) => a + s.area, 0)
  segs.forEach((s, i) => {
    const inside = i >= 9
    for (let n = Math.round((s.area / total) * 9000); n > 0; n--) {
      const t = rand(), r = s.r0 + (s.r - s.r0) * t, a = rand() * TAU
      // Azimuth is measured from +z towards +x, and inner walls face the other way.
      put(Math.sin(a) * r, s.y0 + (s.y - s.y0) * t, Math.cos(a) * r, inside ? a + Math.PI : a, i >= 7 && i <= 10 ? 1.3 : inside ? 0.5 : i < 4 ? 0.6 : 1)
    }
  })
  for (let n = 0; n < 1500; n++) {
    const u = -HANDLE.arc / 2 + rand() * HANDLE.arc, v = rand() * TAU, ring = HANDLE.R + Math.cos(v) * HANDLE.r
    const x = HANDLE.x + Math.cos(u) * ring, z = Math.sin(v) * HANDLE.r * 1.15
    put(x, HANDLE.y + Math.sin(u) * ring * 1.06, z, Math.atan2(x, z), 0.95 + Math.sin(u) * 0.3)
  }
  pts.sort((a, b) => a.k - b.k)
  const upTo = Array.from({ length: 73 }, () => 0)
  for (const p of pts) for (let k = p.k; k <= 72; k++) upTo[k]++
  const tone = new THREE.Color('#e8806c')
  const cloudGeo = new THREE.BufferGeometry()
  cloudGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => p.p), 3))
  cloudGeo.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap((p) => [tone.r * p.c, tone.g * p.c, tone.b * p.c]), 3))
  cloudGeo.setDrawRange(0, 0)
  // Flattened onto the screen, so it reads as a picture and not a thing floating in the room.
  const flat = add(new THREE.Group())
  flat.position.set(1.62, 1.76, -3.348)
  flat.scale.set(2.2, 2.2, 0.008)
  const tilt = add(new THREE.Group(), flat)
  tilt.rotation.x = 0.42
  const spin = add(new THREE.Group(), tilt)
  const cloud = add(new THREE.Points(cloudGeo, new THREE.PointsMaterial({ size: 0.014, vertexColors: true, toneMapped: false })), spin)
  cloud.position.y = -0.24
  cloud.frustumCulled = false

  const show = () => {
    for (let n = 0; n < 72; n++) ticks.setColorAt(n, n < shots ? amber : grey)
    ticks.instanceColor!.needsUpdate = true
    cloudGeo.setDrawRange(0, upTo[shots])
    view.paint(); wall.paint()
  }
  const turn = () => (table.rotation.y = angle)
  const start = () => {
    started = running = true
    elapsed = events = shots = angle = 0
    log.length = 0
    log.push(['app', 'START'])
    turn(); show()
  }
  const finish = () => {
    running = false
    started = true
    shots = 72; angle = 0; flashFor = 0
    flash.visible = false
    log.length = 0
    log.push(['app', 'START'])
    for (let i = 70; i < 73; i++) log.push(['table', 'SHOOT'], ['app', 'NEXT'])
    log.push(['table', 'END'])
    turn(); show()
  }
  show()

  // The turning top and the parts that change stay separate.
  const still = new THREE.Group()
  for (const o of [...group.children]) if (o !== table && o !== flat) still.add(o)
  weld(THREE, still, [flash])
  group.add(still)

  const ex: Exhibit = {
    group,
    update(dt, t, near) {
      spin.rotation.y = 0.5 + t * 0.35
      if (near && !started) start()
      if (flashFor > 0 && (flashFor -= dt) <= 0) flash.visible = false
      if (!running || !dt) return
      elapsed += dt
      const i = Math.min(72, Math.floor(elapsed / PERIOD)), f = elapsed - i * PERIOD
      const k = Math.min(1, f / TURN)
      angle = i < 72 ? (i + k * k * (3 - 2 * k)) * STEP : 0
      turn()
      // Three moments in each step: the table starts to turn, it asks for a photo, the app answers.
      const due = i < 72 ? i * 3 + (f >= NEXT ? 3 : f >= SHOOT ? 2 : 1) : 217
      let changed = false
      while (events < due) {
        const phase = events++ % 3
        if (events === 217) { log.push(['table', 'END']); running = false; changed = true }
        else if (phase === 0) { if (near) ex.sound?.('tick') }
        else if (phase === 1) {
          shots++
          log.push(['table', 'SHOOT'])
          flash.visible = true; flashFor = 0.09
          changed = true
          if (near) ex.sound?.('shutter')
        } else { log.push(['app', 'NEXT']); changed = true }
      }
      if (log.length > 12) log.splice(0, log.length - 12)
      if (changed) show()
    },
    action: {
      label: () => (running || !started ? 'Skip to the end' : 'Scan again'),
      run: () => (running || !started ? finish() : start()),
    },
    status: () => (running ? `Scanning: ${shots} of 72 photos taken.` : started ? 'The simulated scan is finished: 72 photos, 5 degrees apart.' : 'The turntable is ready to scan.'),
  }
  return ex
}
export default build
