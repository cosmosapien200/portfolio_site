import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import data from '../../data/stars.json'
import { altaz, sidereal } from '../../scripts/sky'
import type { Build, Exhibit } from '../kit'

type Star = [ra: number, dec: number, mag: number, type: string, name?: string]
const stars = data as unknown as Star[]
const tint: Record<string, string> = { O: '#a9c4ff', B: '#b8ceff', A: '#dbe5ff', F: '#fbf8ff', G: '#fff1d6', K: '#ffd3a1', M: '#ffb380' }
const LAT = 13.08, LON = 80.27, IST = 5.5 * 3600e3
const R = 7.45, HIGH = 3.2, RAD = Math.PI / 180, NAMES = 14
const CELL = { w: 256, h: 40, cols: 4 }

const build: Build = ({ THREE, mat, fonts, mesh, box, shadow, panel, glow }) => {
  const group = new THREE.Group()
  const add = <T extends InstanceType<typeof THREE.Object3D>>(o: T) => (group.add(o), o)
  type Vec = InstanceType<typeof THREE.Vector3>
  /** A point on the dome: altitude and azimuth in degrees, north towards -z. */
  const dome = (alt: number, az: number, to: Vec, r = R) =>
    to.set(Math.cos(alt * RAD) * Math.sin(az * RAD) * r, HIGH + Math.sin(alt * RAD) * r, -Math.cos(alt * RAD) * Math.cos(az * RAD) * r)

  // --- stars: the sky's rotation is worked out on the graphics card from one number ---
  const sky = new THREE.BufferGeometry()
  sky.setAttribute('position', new THREE.Float32BufferAttribute(stars.length * 3, 3))
  sky.setAttribute('eq', new THREE.Float32BufferAttribute(stars.flatMap((s) => [s[0] * RAD, s[1] * RAD]), 2))
  sky.setAttribute('mag', new THREE.Float32BufferAttribute(stars.map((s) => s[2]), 1))
  sky.setAttribute('color', new THREE.Float32BufferAttribute(stars.flatMap((s) => new THREE.Color(tint[s[3]] ?? '#ffffff').toArray()), 3))
  const uniforms = { lst: { value: 0 }, lat: { value: LAT * RAD }, height: { value: 800 } }
  const points = add(new THREE.Points(sky, new THREE.ShaderMaterial({
    uniforms, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: `uniform float lst, lat, height; attribute vec2 eq; attribute float mag; varying vec3 vC; varying float vA;
      void main() {
        float H = lst - eq.x, d = eq.y;
        vec3 p = vec3(-cos(d) * sin(H), sin(d) * sin(lat) + cos(d) * cos(H) * cos(lat), -(sin(d) * cos(lat) - cos(d) * cos(H) * sin(lat)));
        vec4 mv = modelViewMatrix * vec4(p * ${R.toFixed(2)} + vec3(0., ${HIGH.toFixed(2)}, 0.), 1.);
        gl_Position = p.y < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
        float size = .042 + .2 * pow(10., -.2 * (mag + 1.4));
        float px = size * projectionMatrix[1][1] * height * .5 / -mv.z;
        gl_PointSize = max(px, 2.);
        vC = color;
        vA = clamp(1.2 - mag * .14, .5, 1.) * min(1., px / 2.);
      }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(vC, vA * (1. - smoothstep(.45, 1., r)));
        #include <colorspace_fragment>
      }`,
  })))
  points.frustumCulled = false
  const view = new THREE.Vector4()
  points.onBeforeRender = (renderer) => { uniforms.height.value = renderer.getCurrentViewport(view).w }

  // --- altitude rings at 30 and 60 degrees, and the horizon with a tick every 10 degrees ---
  const lines: number[] = [], shade: number[] = []
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  const line = (p: Vec, q: Vec, color: InstanceType<typeof THREE.Color>) => {
    lines.push(p.x, p.y, p.z, q.x, q.y, q.z)
    shade.push(...color.toArray(), ...color.toArray())
  }
  const faint = new THREE.Color('#2b3546'), rim = new THREE.Color('#4a3a1c')
  for (const [alt, c] of [[0.6, rim], [30, faint], [60, faint]] as const)
    for (let az = 0; az < 360; az += 3) line(dome(alt, az, a, R + 0.02), dome(alt, az + 3, b, R + 0.02), c)
  for (let az = 0; az < 360; az += 10) line(dome(0.6, az, a, R + 0.02), dome(az % 90 ? 2 : 1, az, b, R + 0.02), rim)
  const grid = new THREE.BufferGeometry()
  grid.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3))
  grid.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
  add(new THREE.LineSegments(grid, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false })))

  // --- lettering: every name lives in one picture, and each label is a small card facing the visitor ---
  const named = stars.filter((s) => s[4]).map((s) => ({ s, name: s[4]! }))
  const fixed = [['N', 0, 4.5], ['E', 90, 4.5], ['S', 180, 4.5], ['W', 270, 4.5], ['30°', 3, 31.8], ['60°', 6, 61.8]] as const
  const texts = [...fixed.map((f) => f[0] as string), ...named.map((n) => n.name)]
  const widths: number[] = []
  const atlas = document.createElement('canvas')
  atlas.width = CELL.w * CELL.cols; atlas.height = CELL.h * Math.ceil(texts.length / CELL.cols)
  const c = atlas.getContext('2d')!
  c.textBaseline = 'middle'
  texts.forEach((t, i) => {
    const compass = i < 4
    c.font = compass ? `600 34px ${fonts.title}` : `400 28px ${fonts.body}`
    c.fillStyle = compass ? '#e6ab42' : i < fixed.length ? '#7d868c' : '#b9c0c4'
    c.fillText(t, (i % CELL.cols) * CELL.w + 2, Math.floor(i / CELL.cols) * CELL.h + CELL.h / 2 + 1)
    widths.push(Math.min(CELL.w, Math.ceil(c.measureText(t).width) + 4))
  })
  const texture = new THREE.CanvasTexture(atlas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const ink = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })

  const cards = (count: number) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(count * 12, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(count * 8, 2))
    g.setIndex(Array.from({ length: count }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + i * 4)).flat())
    const o = add(new THREE.Mesh(g, ink))
    o.frustumCulled = false
    return g
  }
  const eye = new THREE.Vector3(0, 1.65, 0.6), up = new THREE.Vector3(0, 1, 0)
  const n = new THREE.Vector3(), right = new THREE.Vector3(), top = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3()
  /** Put card `i` showing text `t` at `p`, shifted right by `offset` metres. */
  const set = (g: InstanceType<typeof THREE.BufferGeometry>, i: number, t: number, h: number, offset: number, show = true) => {
    const pos = g.getAttribute('position') as InstanceType<typeof THREE.BufferAttribute>, uv = g.getAttribute('uv') as InstanceType<typeof THREE.BufferAttribute>
    const w = show ? (widths[t] / CELL.h) * h : 0
    n.subVectors(eye, p).normalize()
    right.crossVectors(up, n).normalize()
    top.crossVectors(n, right)
    const u0 = ((t % CELL.cols) * CELL.w) / atlas.width, u1 = u0 + widths[t] / atlas.width
    const v1 = 1 - (Math.floor(t / CELL.cols) * CELL.h) / atlas.height, v0 = v1 - CELL.h / atlas.height
    for (let k = 0; k < 4; k++) {
      q.copy(p).addScaledVector(right, offset + (k & 1) * w).addScaledVector(top, show ? (k < 2 ? -0.5 : 0.5) * h : 0)
      pos.setXYZ(i * 4 + k, q.x, q.y, q.z)
      uv.setXY(i * 4 + k, k & 1 ? u1 : u0, k < 2 ? v0 : v1)
    }
    pos.needsUpdate = uv.needsUpdate = true
  }
  const marks = cards(fixed.length)
  fixed.forEach(([, az, alt], i) => {
    dome(alt, az, p, R - 0.03)
    const h = i < 4 ? 0.42 : 0.2
    set(marks, i, i, h, i < 4 ? (-widths[i] / CELL.h) * h * 0.5 : 0)
  })
  const labels = cards(NAMES)

  // --- the console ---
  const Z = -2.2
  add(shadow(1.5, 1.5, 0, 0.004, Z))
  const profile = [[0, 0], [0.4, 0], [0.4, 0.045], [0.385, 0.06], [0.23, 0.09], [0.19, 0.14], [0.19, 0.7], [0.23, 0.76], [0.5, 0.83], [0.52, 0.845], [0.52, 0.875], [0.505, 0.89], [0, 0.89]]
  const stem = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 72).toNonIndexed()
  stem.computeVertexNormals()
  add(mesh(stem, mat.graphite, 0, 0, Z))
  const trim = add(mesh(new THREE.TorusGeometry(0.522, 0.004, 8, 96), glow('#8a6420'), 0, 0.86, Z))
  trim.rotation.x = Math.PI / 2
  // A wedge holding the screen, tilted towards whoever stands in the middle.
  const TILT = -0.82
  const desk = add(new THREE.Group())
  desk.position.set(0, 1.03, Z + 0.03)
  desk.rotation.x = TILT
  desk.add(box(0.9, 0.5, 0.045, mat.carbon))
  const screws = mergeGeometries([-0.425, 0.425].flatMap((x) => [-0.225, 0.225].map((y) => new THREE.CircleGeometry(0.009, 12).translate(x, y, 0.0235))))
  desk.add(mesh(screws, mat.steel))
  const cheeks = [-0.3, 0.3].map((x) => {
    const s = new THREE.Shape([[-0.17, 0], [0.17, 0], [-0.13, 0.27]].map(([z, y]) => new THREE.Vector2(z, y)))
    return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.02, 0.89, Z)
  })
  add(mesh(mergeGeometries(cheeks), mat.graphite))

  let offset = 0, from = 0, target = 0, progress = 1, lastDt = 0, stamp = ''
  let count = 0
  let chosen: { s: Star; t: number }[] = []
  const date = new Date()
  const clock = () => {
    date.setTime(Date.now() + offset * 3600e3 + IST)
    return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`
  }
  const turn = () => {
    date.setTime(Date.now() + offset * 3600e3)
    uniforms.lst.value = sidereal(date, LON) * RAD
  }
  const screen = panel(0.84, 0.44, 1100, (g, W, H) => {
    g.fillStyle = '#121414'; g.fillRect(0, 0, W, H)
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#e6ab42'
    g.font = `500 ${H * 0.15}px ${fonts.mono}`
    g.fillText(`Chennai, ${clock()}`, 44, H * 0.22)
    g.font = `400 ${H * 0.082}px ${fonts.mono}`
    const later = Math.round(target % 24)
    g.fillText(later ? `${later} hours from now` : 'Right now', 44, H * 0.37)
    g.fillRect(44, H * 0.45, W - 88, 3)
    g.fillText(`${count} of the ${stars.length.toLocaleString('en-US')} brightest are up`, 44, H * 0.6)
    g.fillText('119,614 stars in the catalogue', 44, H * 0.75)
    g.fillStyle = '#a1a8a5'
    g.font = `400 ${H * 0.072}px ${fonts.mono}`
    g.fillText('Star data: HYG database, CC BY-SA', 44, H * 0.91)
  })
  screen.mesh.position.z = 0.0245
  desk.add(screen.mesh)

  /** Move the name cards with their stars. */
  const follow = () => {
    const lst = uniforms.lst.value / RAD
    for (let i = 0; i < NAMES; i++) {
      const l = chosen[i]
      if (!l) { set(labels, i, 0, 0, 0, false); continue }
      const at = altaz(l.s[0], l.s[1], LAT, lst)
      dome(at.alt, at.az, p, R - 0.04)
      set(labels, i, l.t, 0.21, 0.09, at.alt > 1)
    }
  }
  /** Pick the brightest named stars that are up, without crowding, and count what is above the horizon. */
  const choose = () => {
    const lst = uniforms.lst.value / RAD
    count = stars.filter((s) => altaz(s[0], s[1], LAT, lst).alt > 0).length
    const taken: Vec[] = []
    chosen = []
    for (const [i, { s, name }] of named.entries()) {
      const at = altaz(s[0], s[1], LAT, lst)
      if (at.alt < 7 || chosen.some((l) => l.s[4] === name)) continue
      const here = dome(at.alt, at.az, new THREE.Vector3())
      if (taken.some((o) => o.distanceTo(here) < 0.8)) continue
      taken.push(here)
      chosen.push({ s, t: i + fixed.length })
      if (chosen.length === NAMES) break
    }
    follow()
    stamp = clock()
    screen.paint()
  }
  turn()
  choose()

  const arrive = () => {
    offset = target % 24
    target = offset
    progress = 1
    turn()
    choose()
  }
  const ex: Exhibit = {
    group,
    update(dt) {
      lastDt = dt
      if (progress < 1 && dt) {
        progress = Math.min(1, progress + dt / 2.5)
        const e = progress * progress * (3 - 2 * progress)
        offset = from + (target - from) * e
        if (progress === 1) return arrive()
        turn()
        follow()
        return
      }
      turn()
      // The real sky keeps turning; refresh the writing when the minute changes.
      if (progress === 1 && clock() !== stamp) choose()
    },
    action: {
      label: () => 'Skip ahead three hours',
      run() {
        from = offset
        target += 3
        progress = 0
        ex.sound?.('click')
        // While motion is paused there is no animation to wait for.
        if (!lastDt) arrive()
        else screen.paint()
      },
    },
    status: () => `The sky over Chennai ${Math.round(target % 24) ? `${Math.round(target % 24)} hours from now` : 'right now'}. ${count} of the ${stars.length} brightest stars are above the horizon.`,
  }
  return ex
}
export default build
