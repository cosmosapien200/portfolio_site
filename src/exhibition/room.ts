// The building itself: baked light on flat faces, a softly reflective floor, rooflights and the floor line.
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { H, NORTH, albedo, dome, line, rooflights, type Mat } from '../data/hall'
import { RANGE, SIZE, faces, type Face } from './atlas'
import dayUrl from './light-day.webp?url'
import nightUrl from './light-night.webp?url'

const lit = /* glsl */ `
  uniform sampler2D day; uniform sampler2D night; uniform float dark;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  vec3 bounce(vec2 uv) {
    vec3 d = texture2D(day, uv).rgb, n = texture2D(night, uv).rgb;
    return mix(d * d, n * n, dark) * ${RANGE.toFixed(1)};
  }
  // Hides colour steps in smooth gradients. Half a shade at most, so it can't be seen as grain.
  vec3 dither() { return vec3((hash(gl_FragCoord.xy) - .5) / 255.); }`
const uvs = (f: Face) => {
  const x0 = f.px / SIZE, x1 = (f.px + f.w) / SIZE, y0 = f.py / SIZE, y1 = (f.py + f.h) / SIZE
  return [x0, y0, x1, y0, x1, y1, x0, y1]
}
const quad = [0, 1, 2, 0, 2, 3]

export async function makeRoom() {
  const loader = new THREE.TextureLoader()
  const [day, night] = await Promise.all([dayUrl, nightUrl].map((u) => loader.loadAsync(u)))
  for (const t of [day, night]) { t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace }
  const dark = { value: 0 }
  const all = faces()
  const ground = all.filter((f) => f.mat === 'floor' || (f.mat === 'dome' && f.n[1] === 1))
  const rest = all.filter((f) => !ground.includes(f))

  // Walls, ceiling and furniture: a single mesh, a single draw call.
  const pos: number[] = [], uv: number[] = [], col: number[] = [], index: number[] = []
  for (const f of rest) {
    const k = pos.length / 3
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(f.o[0] + f.u[0] * s + f.v[0] * t, f.o[1] + f.u[1] * s + f.v[1] * t, f.o[2] + f.u[2] * s + f.v[2] * t)
      col.push(...albedo[f.mat as Mat])
    }
    uv.push(...uvs(f))
    index.push(...quad.map((i) => i + k))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(index)
  const shell = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: true, uniforms: { day: { value: day }, night: { value: night }, dark },
    vertexShader: `varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vC; ${lit}
      void main() {
        vec3 c = vC * bounce(vUv);
        // Walls cut by the mirror's near plane can give a few invalid pixels, which the floor's blur would spread into a white patch.
        if (!(c.r >= 0. && c.g >= 0. && c.b >= 0. && c.r + c.g + c.b < 50.)) c = vec3(0.);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += dither();
      }`,
  }))

  // Polished concrete: baked light, faint joints and stains, and a blurred reflection that grows at low angles.
  const fp: number[] = [], fu: number[] = [], fi: number[] = [], fd: number[] = []
  for (const f of ground) {
    const k = fp.length / 3
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { fp.push(f.o[0] + f.u[0] * s + f.v[0] * t, -(f.o[2] + f.u[2] * s + f.v[2] * t), 0); fd.push(f.mat === 'dome' ? 1 : 0) }
    fu.push(...uvs(f)); fi.push(...quad.map((i) => i + k))
  }
  const fg = new THREE.BufferGeometry()
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3))
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2))
  fg.setAttribute('deep', new THREE.Float32BufferAttribute(fd, 1))
  fg.setIndex(fi)
  const floor = new Reflector(fg, {
    textureWidth: 1024, textureHeight: 1024, clipBias: 0.001, multisample: 0,
    shader: {
      name: 'Floor',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, day: { value: null }, night: { value: null }, dark: { value: 0 }, mirror: { value: 1 } },
      vertexShader: `uniform mat4 textureMatrix; attribute float deep; varying vec4 vP; varying vec2 vUv; varying vec3 vW; varying float vD;
        void main() { vUv = uv; vD = deep; vP = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float mirror; varying vec4 vP; varying vec2 vUv; varying vec3 vW; varying float vD; ${lit}
        void main() {
          vec2 q = vW.xz;
          float n = grain(q * .9) * .5 + grain(q * 3.7) * .3 + grain(q * 17.) * .2;
          vec2 j = abs(fract(q / 3. + vec2(.5, .333)) - .5) * 3.;
          float px = fwidth(q.x) + fwidth(q.y);
          float joint = (1. - smoothstep(.006, .010 + px, min(j.x, j.y))) * min(1., .02 / max(px, .02)) * (1. - vD);
          vec3 base = mix(vec3(.40, .405, .40), vec3(.045, .05, .06), vD) * (.86 + .28 * n) * (1. - .45 * joint);
          vec3 c = base * bounce(vUv);
          if (mirror > 0.) {
            vec3 v = normalize(cameraPosition - vW);
            float f = .035 + .5 * pow(1. - max(v.y, 0.), 4.);
            vec2 s = vP.xy / vP.w;
            // The same taps for every pixel: random ones would leave a grain that slides along with the camera.
            // How rough it looks depends on the spot on the floor, so the texture stays put as you walk.
            float rough = .015 + n * .013;
            vec3 r = vec3(0.);
            for (int i = 0; i < 12; i++) {
              float a = float(i) * 2.39996, d = sqrt((float(i) + .5) / 12.) * rough;
              r += texture2D(tDiffuse, s + vec2(cos(a), sin(a)) * d, 2.2 + n).rgb;
            }
            r /= 12.;
            c = mix(c, r, f * mirror);
          }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += dither();
        }`,
    },
  })
  const fm = floor.material as THREE.ShaderMaterial
  fm.uniforms.day.value = day; fm.uniforms.night.value = night; fm.uniforms.dark = dark
  const target = floor.getRenderTarget()
  target.texture.generateMipmaps = true
  target.texture.minFilter = THREE.LinearMipmapLinearFilter
  floor.rotation.x = -Math.PI / 2
  const reflect = floor.onBeforeRender

  // Sky above the rooflights.
  const sky = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const group = new THREE.Group()
  for (const r of rooflights) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), sky)
    m.rotation.x = Math.PI / 2
    m.position.set((r.x0 + r.x1) / 2, H + 0.52, (r.z0 + r.z1) / 2)
    group.add(m)
  }
  // The dome above the round room.
  const cap = new THREE.Mesh(new THREE.SphereGeometry(dome.r + 0.05, 48, 16, 0, 7, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#05070c', side: THREE.BackSide }))
  cap.position.set(dome.x, 3.2, dome.z)
  group.add(cap)

  // The amber floor line.
  const tape = new THREE.MeshBasicMaterial({ color: '#c98a1e', polygonOffset: true, polygonOffsetFactor: -1 })
  for (const path of line) for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], l = Math.hypot(bx - ax, bz - az) + 0.05
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.05), tape)
    m.position.set((ax + bx) / 2, 0.003, (az + bz) / 2)
    m.rotation.set(-Math.PI / 2, 0, -Math.atan2(bz - az, bx - ax))
    group.add(m)
  }
  group.add(shell, floor)
  const [dayTape, nightTape] = [new THREE.Color('#a8741c'), new THREE.Color('#f0a92c')]
  const [daySky, nightSky] = [new THREE.Color(1.5, 1.62, 1.75), new THREE.Color('#0d1626')]
  return {
    group, shell, floor,
    setDark(k: number) {
      dark.value = k
      sky.color.lerpColors(daySky, nightSky, k)
      tape.color.lerpColors(dayTape, nightTape, k)
    },
    /** Reflections are the first thing to go on a slow machine. */
    setMirror(on: boolean) {
      fm.uniforms.mirror.value = on ? 1 : 0
      floor.onBeforeRender = on ? reflect : () => {}
    },
    resizeMirror(w: number, h: number) { target.setSize(Math.max(256, Math.round(w / 2)), Math.max(256, Math.round(h / 2))) },
    north: NORTH,
  }
}
