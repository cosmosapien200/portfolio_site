// Runs the exhibition: camera, walking, picking, and one update per frame. Knows nothing about the page around it.
import * as THREE from 'three'
import { H, PARTITION, angleOf, place, start, stations, viewpoint, type Station } from '../data/hall'
import { makeAudio } from './audio'
import { makeKit, type Build, type Exhibit } from './kit'
import { nearest, path, step, type P2 } from './paths'
import { makeRoom } from './room'

export interface Info { id: string; title: string; tagline: string; facts: string[] }
export interface Events {
  progress(done: number, total: number): void
  /** The exhibit the visitor is standing at, or null while between them. */
  near(id: string | null): void
  /** The current exhibit's button text or state changed. */
  changed(): void
  moved(x: number, z: number, yaw: number): void
  /** What the pointer, or the crosshair while the mouse is locked, is on. */
  hover(id: string | null): void
  /** The mouse was locked to the view, or freed. */
  locked(v: boolean): void
}
const builders: Record<string, () => Promise<{ default: Build }>> = {
  pcgkolect: () => import('./exhibits/pcgkolect'),
  beattag: () => import('./exhibits/beattag'),
  weberrand: () => import('./exhibits/weberrand'),
  scanforge: () => import('./exhibits/scanforge'),
  stegochat: () => import('./exhibits/stegochat'),
  quickdisplay: () => import('./exhibits/quickdisplay'),
  'celestial-catalogue': () => import('./exhibits/celestial-catalogue'),
}
const EYE = 1.65
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export async function openHall(host: HTMLElement, info: Info[], on: Events, opts: { dark: boolean; still: boolean; only?: string; at?: string }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  host.append(canvas)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#05070c')
  const camera = new THREE.PerspectiveCamera(60, 1, 0.08, 70)
  camera.rotation.order = 'YXZ'

  let ratio = Math.min(devicePixelRatio || 1, 2)
  const list = opts.only ? stations.filter((s) => s.id === opts.only) : stations
  const total = list.length + 2
  let done = 0
  on.progress(0, total)
  await document.fonts.ready
  await Promise.all(["600 40px 'Space Grotesk Variable'", "400 40px 'Inter Variable'", "400 40px 'IBM Plex Mono'"].map((f) => document.fonts.load(f)))
  const room = await makeRoom()
  scene.add(room.group)
  on.progress(++done, total)

  // The room lights the exhibits: photograph it from the middle, once by day and once by night.
  const pmrem = new THREE.PMREMGenerator(renderer)
  room.setMirror(false)
  const shoot = (k: number) => { room.setDark(k); return pmrem.fromScene(scene, 0.03, 0.1, 60, { position: new THREE.Vector3(-3, 1.6, 2) }).texture }
  const envs = [shoot(0), shoot(1)]
  room.setMirror(true)
  const sun = new THREE.DirectionalLight('#fff3df', 1.5)
  sun.position.set(4.6, 10, 3)
  const lamp = new THREE.SpotLight('#ffd9a8', 0, 12, 0.92, 0.8, 1.4)
  scene.add(sun, lamp, lamp.target)

  const kit = makeKit(renderer)
  const audio = makeAudio()
  const live = new Map<string, { s: Station; ex: Exhibit; root: THREE.Group }>()

  const words = (c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) => {
    let l = ''
    for (const word of text.split(' ')) {
      if (l && c.measureText(`${l} ${word}`).width > w) { c.fillText(l, x, y); y += lh; l = word } else l = l ? `${l} ${word}` : word
    }
    c.fillText(l, x, y)
    return y + lh
  }
  const wallText = (s: Station, i: Info) => {
    const ink = s.look === 'north' ? '#d5dae0' : '#1a1c1d'
    const t = kit.panel(1.9, 2.3, 300, (c, W) => {
      const u = W / 100
      c.fillStyle = ink
      c.textBaseline = 'top'
      c.font = `500 ${u * 30}px ${kit.fonts.title}`
      c.fillText(s.letter, -u * 1.5, 0)
      let size = 13.5
      c.font = `600 ${u * size}px ${kit.fonts.title}`
      while (c.measureText(i.title).width > W - u * 2) c.font = `600 ${u * (size -= 0.5)}px ${kit.fonts.title}`
      c.fillText(i.title, 0, u * 37)
      c.font = `400 ${u * 6.4}px ${kit.fonts.body}`
      let y = words(c, i.tagline, 0, u * 55, W - u * 4, u * 8.8) + u * 5
      c.fillRect(0, y, u * 14, u * 0.45)
      y += u * 5
      c.font = `400 ${u * 4.9}px ${kit.fonts.mono}`
      for (const f of i.facts) y = words(c, f, 0, y, W - u * 4, u * 6.8) + u * 2
    }, { clear: true })
    t.mesh.position.set(...s.text)
    t.mesh.scale.setScalar(s.text[2] < -3 ? 1.3 : 1.1)
    return t.mesh
  }
  // The name over the north door.
  if (!opts.only) {
    const sign = kit.panel(3.7, 1.1, 260, (c, W, H2) => {
      c.fillStyle = '#e9ebe8'
      c.textAlign = 'center'; c.textBaseline = 'middle'
      c.font = `500 ${W * 0.132}px ${kit.fonts.title}`
      c.fillText('Lokeshwaran P', W / 2, H2 / 2)
    }, { clear: true })
    sign.mesh.position.set(0, 3.95, room.north + 0.01)
    scene.add(sign.mesh)
  }
  // Lamps on tracks.
  const fixtures = new THREE.Group()
  for (const x of [-5.6, 5.6]) fixtures.add(kit.box(0.05, 0.05, 27, kit.mat.carbon, x, H - 0.03, -2))
  for (const s of list) if (s.look !== 'north') {
    for (const d of [-1, 1]) {
      const can = kit.cylinder(0.055, 0.22, kit.mat.carbon, Math.sign(s.at[0]) * 5.6, H - 0.2, s.at[1] + d * 0.8, 16)
      can.rotation.z = Math.sign(s.at[0]) * 0.6
      fixtures.add(can)
    }
  }
  scene.add(fixtures)

  await Promise.all(list.map(async (s) => {
    const root = new THREE.Group()
    root.position.set(s.at[0], 0, s.at[1])
    root.rotation.y = angleOf[s.look]
    root.userData.id = s.id
    try {
      const ex = await (await builders[s.id]()).default(kit)
      ex.sound = audio.at(s)
      root.add(ex.group)
      live.set(s.id, { s, ex, root })
    } catch (e) { console.error(`Exhibit ${s.id} did not load`, e) }
    const i = info.find((q) => q.id === s.id)
    if (i) root.add(wallText(s, i))
    scene.add(root)
    on.progress(++done, total)
  }))

  // --- visitor ---
  const me = { x: start.x, z: start.z, yaw: start.yaw, pitch: 0 }
  /** Jumping: height above the floor, vertical speed, how far the knees are bent, and how long a press still counts. */
  const air = { y: 0, v: 0, bend: 0, asked: 0 }
  const keys = new Set<string>()
  let trip: { pts: P2[]; lens: number[]; len: number; t: number; dur: number; yaw0: number; pitch0: number; yaw1: number | null; pitch1: number } | null = null
  let current: string | null = null, clock = 0, paused = false, running = false, raf = 0, last = 0, stride = 0, strides = 0
  let dark = opts.dark ? 1 : 0, darkTo = dark, vx = 0, vz = 0, still = opts.still
  const poseAt = (s: Station) => {
    // On a tall screen, stand further back so the whole exhibit fits across.
    const more = camera.aspect < 0.9 && s.look !== 'north' ? 2.4 : 0
    const [x, z] = nearest(...place(s, 0, s.back + more))
    return { x, z, yaw: angleOf[s.look], pitch: Math.atan2(s.eye - EYE, s.back + more + 0.8) }
  }
  const applyDark = () => {
    room.setDark(dark)
    scene.environment = dark > 0.5 ? envs[1] : envs[0]
    scene.environmentIntensity = dark > 0.5 ? 1.5 : 1
    sun.intensity = 1.5 * (1 - dark) + 0.12
    lamp.intensity = 90 * dark
  }
  let inset = 0
  const size = () => {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h)
    room.resizeMirror(w * ratio, h * ratio)
    camera.aspect = w / h
    // Tall screens get a wider vertical view so an exhibit still fits across.
    camera.fov = w / h > 1.5 ? 56 : Math.min(84, (2 * Math.atan(Math.tan(0.7) / Math.max(0.55, w / h)) * 180) / Math.PI)
    // Keep the middle of the view clear of whatever covers the left edge.
    if (inset) camera.setViewOffset(w, h, -inset / 2, 0, w, h); else camera.clearViewOffset()
    camera.updateProjectionMatrix()
    if (!running) frame(0)
  }
  const setCurrent = () => {
    let best: Station | null = null, d = 3.2
    for (const s of list) {
      const [x, z] = viewpoint(s), e = Math.hypot(me.x - x, me.z - z)
      const inBay = me.x > s.bay[0] && me.x < s.bay[2] && me.z > s.bay[1] && me.z < s.bay[3]
      if (inBay ? d > 0 : e < d) { best = s; d = inBay ? 0 : e }
    }
    const id = best?.id ?? null
    if (id === current) return
    if (current) live.get(current)?.ex.leave?.()
    current = id
    if (best) {
      const a = angleOf[best.look]
      lamp.position.set(best.at[0] + Math.sin(a) * 2.4, H - 0.3, best.at[1] + Math.cos(a) * 2.4)
      lamp.target.position.set(best.at[0], 1, best.at[1])
    }
    on.near(id)
  }
  const go = (to: P2, yaw: number | null, pitch: number) => {
    if (still && yaw !== null) {
      // No flying for people who asked for less motion: arrive at once.
      const [x, z] = nearest(...to)
      Object.assign(me, { x, z, yaw, pitch })
      air.y = air.v = air.bend = 0
      trip = null
      host.animate([{ opacity: 0 }, { opacity: 1 }], 220)
      return
    }
    const pts = path([me.x, me.z], to)
    const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
    const len = lens.reduce((a, b) => a + b, 0)
    trip = { pts, lens, len, t: 0, dur: Math.min(3.4, 0.7 + len * 0.17), yaw0: me.yaw, pitch0: me.pitch, yaw1: yaw, pitch1: pitch }
  }
  const along = (d: number): P2 => {
    const { pts, lens } = trip!
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) { const k = lens[i] ? Math.min(1, d / lens[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k] }
      d -= lens[i]
    }
    return pts[pts.length - 1]
  }

  const pad = () => {
    const p = navigator.getGamepads?.().find((q) => q)
    if (!p) return { x: 0, y: 0, lx: 0, ly: 0 }
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v)
    p.buttons.forEach((b, i) => {
      if (b.pressed && !held.has(i)) { if (i === 0) act(); if (i === 1) jump(); if (i === 4) next(-1); if (i === 5) next(1); if (i === 3) setDark(!darkTo) }
      if (b.pressed) held.add(i); else held.delete(i)
    })
    return { x: dz(p.axes[0]), y: dz(p.axes[1]), lx: dz(p.axes[2]), ly: dz(p.axes[3]) }
  }
  const held = new Set<number>()

  const walk = (dt: number) => {
    const k = (...c: string[]) => (c.some((q) => keys.has(q)) ? 1 : 0)
    const p = pad()
    let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - p.y, r = k('KeyD') - k('KeyA') + p.x
    const spin = k('ArrowLeft') - k('ArrowRight')
    me.yaw += (spin * 1.7 - p.lx * 2.2) * dt
    me.pitch = Math.max(-1.1, Math.min(1.35, me.pitch - p.ly * 1.6 * dt))
    if (f || r || spin) trip = trip && !f && !r && !spin ? trip : null
    const m = Math.max(1, Math.hypot(f, r)), speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5.6 : 3.1
    f = (f / m) * speed; r = (r / m) * speed
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw)
    const g = 1 - Math.exp(-dt * 11)
    vx += (-s * f + c * r - vx) * g; vz += (-c * f - s * r - vz) * g
    let moved = 0
    if (trip) {
      trip.t = Math.min(1, trip.t + dt / trip.dur)
      const e = ease(trip.t), [x, z] = along(e * trip.len), [ax, az] = along(Math.min(trip.len, e * trip.len + 1.4))
      moved = Math.hypot(x - me.x, z - me.z)
      me.x = x; me.z = z
      const ahead = trip.len - e * trip.len > 0.3 && trip.len > 1.5 ? Math.atan2(-(ax - x), -(az - z)) : me.yaw
      const end = trip.yaw1 ?? ahead
      // Look where you are going, then turn to face the exhibit on arrival.
      const late = trip.yaw1 === null ? 0 : Math.max(0, Math.min(1, (e - 0.45) / 0.5))
      const want = ahead + wrap(end - ahead) * (late * late * (3 - 2 * late))
      me.yaw += wrap(want - me.yaw) * (1 - Math.exp(-dt * (trip.len > 1.5 ? 5.5 : 9)))
      me.pitch += (trip.pitch1 - me.pitch) * (1 - Math.exp(-dt * 4))
      if (trip.t === 1 && (trip.yaw1 === null || Math.abs(wrap(trip.yaw1 - me.yaw)) < 0.004)) trip = null
    } else if (Math.abs(vx) + Math.abs(vz) > 0.01) {
      const [x, z] = step(me.x, me.z, vx * dt, vz * dt)
      moved = Math.hypot(x - me.x, z - me.z)
      me.x = x; me.z = z
    }
    // Up and down. Holding Space keeps hopping.
    if (air.y === 0 && (air.asked > 0 || keys.has('Space'))) { air.v = 4.2; air.asked = 0; stride = 0; audio.jump() }
    air.asked = Math.max(0, air.asked - dt)
    if (air.y > 0 || air.v > 0) {
      air.y += air.v * dt - 6 * dt * dt
      air.v -= 12 * dt
      if (air.y <= 0) { audio.land(); air.bend = still ? 0 : 0.11; air.y = air.v = stride = 0 }
      return
    }
    air.bend *= Math.exp(-dt * 9)
    stride += moved
    const pace = moved / Math.max(dt, 0.001)
    if (stride > (pace > 4 ? 1.25 : 0.78)) { stride = 0; audio.footstep(strides++, pace > 4) }
  }
  // A press just before landing still counts.
  const jump = () => { air.asked = 0.15 }

  const eye = new THREE.Vector3(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 4)
  function frame(dt: number, draw = true) {
    walk(dt)
    if (dark !== darkTo) { dark = still ? darkTo : Math.abs(darkTo - dark) < 0.02 ? darkTo : dark + (darkTo - dark) * (1 - Math.exp(-dt * 5)); applyDark() }
    camera.position.set(me.x, EYE + air.y - air.bend, me.z)
    camera.rotation.set(me.pitch, me.yaw, 0)
    camera.updateMatrixWorld()
    setCurrent()
    if (!paused) clock += dt
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { s, ex, root } of live.values()) {
      ball.center.set(s.at[0], 1.5, s.at[1])
      ball.radius = s.look === 'north' ? 9 : 4.5
      root.visible = frustum.intersectsSphere(ball)
      if ((root.visible || s.id === current) && ball.center.distanceTo(camera.position) < 17) ex.update?.(paused ? 0 : dt, clock, s.id === current)
    }
    audio.listener(me.x, camera.position.y, me.z, me.yaw)
    on.moved(me.x, me.z, me.yaw)
    if (draw) renderer.render(scene, camera)
  }
  // Watch the frame rate and give up detail before giving up smoothness.
  let slow = 0, count = 0, tier = 0
  const tune = (ms: number) => {
    if (ms > 120) return // a single hiccup, or a tab coming back, says nothing about the machine
    count++
    if (ms > 24) slow++
    if (count < 50) return
    if (slow > 28 && tier < 3) {
      tier++
      if (tier === 1) ratio = Math.min(ratio, 1)
      if (tier === 2) room.setMirror(false)
      if (tier === 3) ratio = 0.7
      size()
    }
    slow = count = 0
  }
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    const ms = Math.max(0, now - last) // the first frame's timestamp can be from before the start
    last = now
    frame(Math.min(ms / 1000, 0.06))
    tune(ms)
    if (isLocked() && ++looks % 8 === 0) watch()
  }
  let looks = 0
  const run = (v: boolean) => {
    running = v && !document.hidden
    wanted = v
    cancelAnimationFrame(raf)
    keys.clear()
    if (running) { last = performance.now(); raf = requestAnimationFrame(tick) }
  }
  let wanted = false
  document.addEventListener('visibilitychange', () => run(wanted))

  // --- actions ---
  const goTo = (id: string) => { const s = list.find((q) => q.id === id); if (s) { const p = poseAt(s); go([p.x, p.z], p.yaw, p.pitch) } }
  let lastStop = -1
  const next = (d: number) => {
    const i = current ? list.findIndex((s) => s.id === current) : lastStop
    lastStop = current || lastStop >= 0 ? (i + d + list.length) % list.length : d > 0 ? 0 : list.length - 1
    goTo(list[lastStop].id)
  }
  const act = () => { const e = current && live.get(current); if (e && e.ex.action) { e.ex.action.run(); on.changed() } }
  const setDark = (v: boolean | number) => { darkTo = v ? 1 : 0; if (!running) { dark = darkTo; applyDark(); frame(0) } on.changed() }

  // --- pointer: a click locks the mouse to the view, Escape frees it. Touch drags to look and taps to go. ---
  const isLocked = () => document.pointerLockElement === canvas
  const lock = () => {
    // Browsers refuse for about a second after Escape, or without a recent click. Dragging still works then.
    try { Promise.resolve(canvas.requestPointerLock() as unknown).catch(() => {}) } catch {}
  }
  document.addEventListener('pointerlockchange', () => { down = aimed = null; canvas.style.cursor = 'pointer'; on.hover(null); on.locked(isLocked()) })
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2()
  const pick = (e: { clientX: number; clientY: number }) => {
    const b = canvas.getBoundingClientRect()
    pt.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
    if (isLocked()) pt.set(0, 0)
    ray.setFromCamera(pt, camera)
    const hits = ray.intersectObjects([room.shell, room.floor, ...[...live.values()].filter((l) => l.root.visible).map((l) => l.root)], true)
    const h = hits[0]
    if (!h) return null
    let o: THREE.Object3D | null = h.object
    while (o && !o.userData.id) o = o.parent
    return { point: h.point, id: (o?.userData.id as string) ?? null, floor: h.object === room.floor }
  }
  let down: { x: number; y: number; id: number; moved: number } | null = null
  const lookBy = (dx: number, dy: number, k: number) => {
    if (trip && isLocked()) return // a twitch of the mouse should not end the walk to an exhibit
    trip = null
    me.yaw += dx * k
    me.pitch = Math.max(-1.1, Math.min(1.35, me.pitch + dy * k))
  }
  /** A click while locked: use what the crosshair is on. */
  const aim = () => {
    const id = pick({ clientX: 0, clientY: 0 })?.id
    if (id && id === current && !trip) act()
    else if (id) goTo(id)
  }
  let aimed: string | null = null
  const watch = () => { const id = trip ? null : pick({ clientX: 0, clientY: 0 })?.id ?? null; if (id !== aimed) on.hover((aimed = id)) }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return
    if (isLocked()) return aim()
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    // Some browsers report one huge jump just after locking.
    if (isLocked()) return Math.abs(e.movementX) + Math.abs(e.movementY) < 400 ? lookBy(-e.movementX, -e.movementY, 0.0021) : undefined
    if (down?.id !== e.pointerId) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y
    down.x = e.clientX; down.y = e.clientY
    down.moved += Math.abs(dx) + Math.abs(dy)
    if (down.moved > 6) { canvas.style.cursor = 'grabbing'; lookBy(dx, dy, (camera.fov * Math.PI) / 180 / host.clientHeight) }
  })
  const up = (e: PointerEvent) => {
    const click = down && down.moved <= 6
    down = null
    canvas.style.cursor = 'pointer'
    if (!click || e.type === 'pointercancel') return
    if (e.pointerType === 'mouse') return lock()
    const p = pick(e)
    if (!p) return
    if (p.id && p.id === current && !trip) act()
    else if (p.id) goTo(p.id)
    else go([p.point.x, p.point.z], null, 0)
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  const onKey = (e: KeyboardEvent) => {
    if (e.type === 'keyup') { keys.delete(e.code); return }
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return
    // Leave keys alone while someone is using a control or typing.
    const t = e.target as HTMLElement
    if (t.closest('input, select, textarea, dialog')) return
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault() }
    // On a focused button or link, Space still presses it.
    if (e.code === 'Space' && !t.closest('button, a, summary')) { e.preventDefault(); if (!e.repeat) { keys.add(e.code); jump() } }
    if (e.repeat) return
    if (e.code === 'KeyE' || (e.code === 'Enter' && t === canvas)) act()
    if (e.code === 'BracketLeft') next(-1)
    if (e.code === 'BracketRight') next(1)
    const n = /^Digit([1-9])$/.exec(e.code)
    if (n && list[+n[1] - 1]) goTo(list[+n[1] - 1].id)
  }
  addEventListener('keydown', onKey)
  addEventListener('keyup', onKey)
  addEventListener('blur', () => keys.clear())

  camera.aspect = host.clientWidth / host.clientHeight
  if (opts.at) { const s = list.find((q) => q.id === opts.at); if (s) { Object.assign(me, poseAt(s)); lastStop = list.indexOf(s) } }
  applyDark()
  size()
  // Get everything onto the graphics card while the loading bar is still up. Left alone, each object is prepared the
  // first time it comes into view, which stutters when someone looks around quickly.
  const warm = async () => {
    const mirror = room.floor.getRenderTarget()
    // The reflection needs its own version of every shader.
    for (const target of [mirror, null]) { renderer.setRenderTarget(target); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready }
    const hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = []
    scene.traverse((o) => {
      if (!o.visible) { o.visible = true; hidden.push(o) }
      if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) }
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
      if (m?.map?.image) renderer.initTexture(m.map)
    })
    for (const { ex } of live.values()) ex.update?.(0, 0, false)
    renderer.render(scene, camera)
    // Reading a pixel back waits until the card has really finished, rather than just queued the work.
    const gl = renderer.getContext()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    for (const o of hidden) o.visible = false
    for (const o of culled) o.frustumCulled = true
  }
  await warm().catch((e) => console.warn('Could not prepare the hall ahead of time', e))
  frame(0)
  on.progress(++done, total)
  new ResizeObserver(size).observe(host)

  return {
    canvas, goTo, next, act, setDark, run, lock,
    get dark() { return darkTo === 1 },
    get paused() { return paused },
    current: () => (current ? live.get(current)?.ex : undefined),
    setPaused(v: boolean) { paused = v; on.changed() },
    setSound: audio.set,
    setInset(px: number) { if (px !== inset) { inset = px; size() } },
    setStill(v: boolean) { still = v },
    toEntrance() { go([start.x, start.z], start.yaw, 0) },
    /** For the still pictures and the tests. */
    pose(x: number, z: number, yaw: number, pitch: number, fov?: number) {
      trip = null; Object.assign(me, { x, z, yaw, pitch }); air.y = air.v = air.bend = 0
      if (fov) { camera.fov = fov; camera.updateProjectionMatrix() }
      frame(0)
    },
    advance(seconds: number) { for (let t = 0; t < seconds; t += 1 / 30) frame(1 / 30, false); frame(0) },
    project(x: number, y: number, z: number) { eye.set(x, y, z).project(camera); return [(eye.x + 1) / 2, (1 - eye.y) / 2, eye.z] },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, tier, ratio, height: air.y }),
    partition: PARTITION,
  }
}
export type Hall = Awaited<ReturnType<typeof openHall>>
