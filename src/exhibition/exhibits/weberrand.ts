import type { Build } from '../kit'
import cover from '../../content/projects/weberrand/cover.jpg?url'

const W = 4.2, H = 2.36, SX = -1, SY = 2.1, SZ = -2.105

// Prompt tokens per chore, from the results table in the project's write-up.
const TOKENS = 50, PITCH = 0.0168
const stacks = [
  { x: 1.575, name: 'One action per call', tokens: 3987, color: '#80878b' },
  { x: 2.125, name: 'Local model', tokens: 1490, color: '#e0a030' },
  { x: 2.675, name: 'Skill cache', tokens: 188, color: '#8fa596' },
  { x: 3.225, name: 'Direct steps', tokens: 109, color: '#5f7567' },
]

const build: Build = async ({ THREE, mat, colors, fonts, mesh, box, cylinder, shadow, panel, image }) => {
  const group = new THREE.Group()

  // --- screen ---
  const rect = <T extends import('three').Path>(p: T, w: number, h: number) => {
    p.moveTo(-w / 2, -h / 2); p.lineTo(w / 2, -h / 2); p.lineTo(w / 2, h / 2); p.lineTo(-w / 2, h / 2); p.closePath()
    return p
  }
  const ring = rect(new THREE.Shape(), W + 0.096, H + 0.096)
  ring.holes.push(rect(new THREE.Path(), W + 0.012, H + 0.012))
  const rim = new THREE.ExtrudeGeometry(ring, { depth: 0.06, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 })
  group.add(mesh(rim, mat.graphite, SX, SY, SZ - 0.025), box(W + 0.08, H + 0.08, 0.02, mat.carbon, SX, SY, SZ - 0.012))
  // Standoffs carry it a few centimetres off the wall.
  for (const x of [-1.6, 1.6]) for (const y of [-0.85, 0.85]) group.add(box(0.14, 0.14, 0.08, mat.dark, SX + x, SY + y, SZ - 0.055))

  const poster = await image(cover)
  const face = new THREE.MeshBasicMaterial({ map: poster, toneMapped: false })
  group.add(mesh(new THREE.PlaneGeometry(W, H), face, SX, SY, SZ))

  const play = panel(0.44, 0.44, 600, (c, s) => {
    const m = s / 2
    c.fillStyle = 'rgba(10,12,16,.55)'
    c.beginPath(); c.arc(m, m, s * 0.46, 0, 7); c.fill()
    c.strokeStyle = c.fillStyle = '#ebedea'
    c.lineWidth = s * 0.022
    c.stroke()
    c.beginPath(); c.moveTo(s * 0.4, s * 0.32); c.lineTo(s * 0.7, m); c.lineTo(s * 0.4, s * 0.68); c.closePath(); c.fill()
  }, { clear: true })
  play.mesh.position.set(SX, SY, SZ + 0.004)
  group.add(play.mesh)

  // --- film: nothing is fetched until someone asks for it ---
  let video: HTMLVideoElement | null = null, film: import('three').VideoTexture | null = null
  let playing = false
  const show = (t: import('three').Texture) => { face.map = t; face.needsUpdate = true }
  const reset = () => {
    playing = false
    video?.pause()
    if (video) video.currentTime = 0
    show(poster)
    play.mesh.visible = true
  }
  const pause = () => {
    if (!playing) return
    playing = false
    video!.pause()
    play.mesh.visible = true
  }
  const start = () => {
    if (!video) {
      const v = (video = document.createElement('video'))
      v.preload = 'none'
      v.playsInline = true
      v.src = '/video/weberrand.mp4'
      // Keep the poster up until there is a frame to show, so the screen never goes black.
      v.addEventListener('playing', () => {
        if (!film) { film = new THREE.VideoTexture(v); film.colorSpace = THREE.SRGBColorSpace }
        show(film)
      })
      v.addEventListener('ended', reset)
      v.addEventListener('error', reset)
    }
    video.muted = false
    video.volume = 0.8
    playing = true
    play.mesh.visible = false
    // Pausing before playback begins rejects with AbortError, which is not a failure.
    video.play().catch((e: DOMException) => { if (e.name !== 'AbortError') reset() })
  }

  // --- the sculpture: one disc is 50 tokens ---
  const r = 0.11, t = 0.0146, b = 0.0028
  const puck = new THREE.LatheGeometry([[0, -t / 2], [r - b, -t / 2], [r, -t / 2 + b], [r, t / 2 - b], [r - b, t / 2], [0, t / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 36)
  const flat = puck.toNonIndexed()
  flat.computeVertexNormals()
  const counts = stacks.map((s) => Math.round(s.tokens / TOKENS))
  const discs = new THREE.InstancedMesh(flat, new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.45 }), counts.reduce((a, n) => a + n))
  const o = new THREE.Object3D(), tint = new THREE.Color()
  let at = 0, seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  stacks.forEach((s, i) => {
    group.add(cylinder(0.128, 0.012, mat.dark, s.x, 0.506, -0.08, 48), shadow(0.42, 0.42, s.x, 0.502, -0.08))
    for (let k = 0; k < counts[i]; k++) {
      // Set down by hand: a millimetre or two out, never a perfect column.
      o.position.set(s.x + rand() * 0.004, 0.512 + PITCH * k + t / 2, -0.08 + rand() * 0.004)
      o.rotation.set(0, rand() * 6, 0)
      o.updateMatrix()
      discs.setMatrixAt(at, o.matrix)
      discs.setColorAt(at++, tint.set(s.color).multiplyScalar(1 + rand() * 0.12))
    }
  })
  group.add(discs)

  // Printed straight onto the front of the plinth.
  const labels = panel(2.2, 0.46, 720, (c, cw) => {
    const m = cw / 2.2
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    for (const s of stacks) {
      const x = (s.x - 1.3) * m
      c.fillStyle = s.color
      c.fillRect(x - 0.11 * m, 0.012 * m, 0.22 * m, 0.016 * m)
      c.fillStyle = colors.carbon
      c.font = `600 ${0.112 * m}px ${fonts.title}`
      c.fillText(s.tokens.toLocaleString('en-US'), x, 0.15 * m)
      let size = 0.056
      c.font = `500 ${size * m}px ${fonts.body}`
      while (c.measureText(s.name).width > 0.52 * m) c.font = `500 ${(size -= 0.002) * m}px ${fonts.body}`
      c.fillText(s.name, x, 0.24 * m)
    }
    c.fillStyle = 'rgba(18,18,18,.3)'
    c.fillRect(0.1 * m, 0.295 * m, 2 * m, 0.004 * m)
    c.fillStyle = colors.carbon
    c.font = `500 ${0.062 * m}px ${fonts.body}`
    c.fillText('Prompt tokens per chore. One disc is 50 tokens.', cw / 2, 0.39 * m)
  }, { clear: true })
  labels.mesh.position.set(2.4, 0.25, 0.503)
  group.add(labels.mesh)

  return {
    group,
    action: { label: () => (playing ? 'Pause the film' : 'Play the film, 4:25'), run: () => (playing ? pause() : start()) },
    status: () => (playing ? 'The WebErrand demo film is playing.' : 'The film is stopped. Beside it, stacks of discs compare prompt tokens per chore: 3,987 for one action per call, 1,490 for the local model, 188 for the skill cache and 109 for direct steps.'),
    leave: pause,
  }
}
export default build
