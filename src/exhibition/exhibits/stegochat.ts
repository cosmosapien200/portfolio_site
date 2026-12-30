import type { Build } from '../kit'
import cover from '../../components/demos/steg-cover.jpg?url'
import { hide, reveal } from '../../scripts/steg'

const W = 3.4, H = 1.91, X = -0.6, Y = 1.95, Z = -0.93
const PW = 480, PH = 270, MARGIN = 0.12, BAR = 0.06, SECONDS = 3
const RAIL = H / 2 + MARGIN + 0.135

// Said by the project's own write-up, repeated until the written rows are easy to see.
const PARAGRAPH = 'Encryption hides what you said. It does not hide that you said something. StegoChat explores the second half: concealing that a private message was sent at all. A message is written into the data of an image. The image looks normal to anyone who sees it, and the recipient extracts the text at the other end. '
const MESSAGE = PARAGRAPH.repeat(40)

const build: Build = async ({ THREE, mat, colors, fonts, mesh, box, cylinder, panel, image }) => {
  const group = new THREE.Group()

  // --- the pictures: the photo with the message in it, and its lowest bits ---
  const source = (await image(cover)).image as HTMLImageElement
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = PW; c.height = PH
    return [c, c.getContext('2d', { willReadFrequently: true })!] as const
  }
  const [photo, pc] = canvas(), [plane, qc] = canvas()
  const crop = (source.width * PH) / PW
  pc.drawImage(source, 0, (source.height - crop) / 2, source.width, crop, 0, 0, PW, PH)
  const pixels = pc.getImageData(0, 0, PW, PH)
  pixels.data.set(hide(pixels.data, MESSAGE))
  pc.putImageData(pixels, 0, 0)
  const low = qc.createImageData(PW, PH)
  for (let i = 0; i < low.data.length; i++) low.data[i] = i % 4 === 3 || pixels.data[i] & 1 ? 255 : 0
  qc.putImageData(low, 0, 0)
  const found = reveal(pixels.data) ?? ''
  const bytes = new TextEncoder().encode(MESSAGE).length
  const rows = Math.ceil(((bytes + 6) * 8) / 3 / PW)

  const picture = (c: HTMLCanvasElement, z: number) => {
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = THREE.LinearFilter
    if (c === plane) map.magFilter = THREE.NearestFilter
    const o = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false }), X, Y, z)
    group.add(o)
    return { o, map }
  }
  picture(photo, Z)
  const bits = picture(plane, Z + 0.002)

  // --- mat board and frame ---
  const rect = <T extends import('three').Path>(p: T, w: number, h: number) => {
    p.moveTo(-w / 2, -h / 2); p.lineTo(w / 2, -h / 2); p.lineTo(w / 2, h / 2); p.lineTo(-w / 2, h / 2); p.closePath()
    return p
  }
  const ring = (w: number, h: number, edge: number, depth: number, bevel: number) => {
    const s = rect(new THREE.Shape(), w + edge * 2, h + edge * 2)
    s.holes.push(rect(new THREE.Path(), w, h))
    return new THREE.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 })
  }
  const mw = W + MARGIN * 2, mh = H + MARGIN * 2
  group.add(
    mesh(ring(W + 0.008, H + 0.008, MARGIN - 0.004, 0.012, 0.004), mat.paper, X, Y, Z - 0.004),
    mesh(ring(mw + 0.012, mh + 0.012, 0.062, 0.075, 0.008), mat.graphite, X, Y, Z - 0.03),
    box(mw + 0.1, mh + 0.1, 0.03, mat.carbon, X, Y, Z - 0.022),
  )

  // --- the scanner: two steel rails and a bar that rides them ---
  const rail = mw / 2 + 0.16
  for (const y of [-RAIL, RAIL]) {
    const rod = cylinder(0.014, rail * 2, mat.steel, X, Y + y, Z + 0.09, 16)
    rod.rotation.z = Math.PI / 2
    group.add(rod)
    for (const x of [-rail, rail]) {
      group.add(box(0.06, 0.08, 0.17, mat.dark, X + x, Y + y, Z + 0.015))
      const screw = cylinder(0.012, 0.008, mat.steel, X + x, Y + y, Z + 0.103, 12)
      screw.rotation.x = Math.PI / 2
      group.add(screw)
    }
  }
  const bar = new THREE.Group()
  bar.add(box(BAR, RAIL * 2, 0.022, mat.steel, 0, 0, 0.128), box(0.008, H, 0.004, mat.carbon, 0, 0, 0.14))
  for (const y of [-RAIL, RAIL]) {
    bar.add(box(0.14, 0.07, 0.07, mat.dark, 0, y, 0.09))
    for (const x of [-0.045, 0.045]) {
      const screw = cylinder(0.01, 0.008, mat.steel, x, y, 0.128, 12)
      screw.rotation.x = Math.PI / 2
      bar.add(screw)
    }
  }
  bar.position.set(X, Y, Z)
  group.add(bar)

  // --- caption screen under the frame ---
  const cy = 0.42
  group.add(box(2.66, 0.5, 0.05, mat.graphite, X, cy, Z - 0.045))
  let typed = 0
  const open = found.slice(0, found.indexOf('.', found.indexOf('. ') + 1) + 1)
  const caption = panel(2.6, 0.44, 600, (c, cw, ch) => {
    const m = cw / 2.6
    c.fillStyle = '#121414'
    c.fillRect(0, 0, cw, ch)
    c.textBaseline = 'middle'
    if (!typed) {
      c.textAlign = 'center'
      c.fillStyle = '#ebedea'
      c.font = `500 ${0.125 * m}px ${fonts.title}`
      c.fillText('This photo is carrying a message.', cw / 2, ch * 0.34)
      c.fillStyle = colors.sage
      c.fillText('Can you see it?', cw / 2, ch * 0.67)
      return
    }
    c.textAlign = 'left'
    c.fillStyle = '#e6ab42'
    c.font = `400 ${0.066 * m}px ${fonts.mono}`
    c.fillText(`${bytes.toLocaleString('en-US')} bytes, read back from the top ${rows} rows`, 0.08 * m, 0.075 * m)
    c.fillStyle = '#ebedea'
    c.font = `400 ${0.08 * m}px ${fonts.mono}`
    let line = '', y = 0.212 * m, left = Math.floor(typed)
    // Wrap the whole sentence first so words do not jump between lines while typing.
    const put = () => {
      if (left > 0) c.fillText(line.slice(0, left), 0.08 * m, y)
      left -= line.length + 1
      y += 0.118 * m
    }
    for (const word of `${open} …`.split(' ')) {
      if (line && c.measureText(`${line} ${word}`).width > cw - 0.16 * m) { put(); line = word } else line = line ? `${line} ${word}` : word
    }
    put()
  })
  caption.mesh.position.set(X, cy, Z - 0.018)
  group.add(caption.mesh)

  // p is where the bar is: 0 parked left of the picture, 1 parked right of it.
  let p = 0, to = 0, tick = 0, since = 0
  const full = open.length + 2
  const place = () => {
    const x = -W / 2 - BAR + (W + BAR * 2) * p
    bar.position.x = X + x
    const q = Math.max(0, Math.min(1, x / W + 0.5))
    bits.o.visible = q > 0
    bits.o.scale.x = q || 1
    bits.o.position.x = X - (W * (1 - q)) / 2
    bits.map.repeat.x = q
  }
  place()

  const ex: import('../kit').Exhibit = {
    group,
    update(dt, _t, near) {
      if (p !== to) {
        p = to ? Math.min(1, p + dt / SECONDS) : Math.max(0, p - dt / SECONDS)
        place()
        if ((tick += dt) > 0.15) { tick = 0; if (near) ex.sound?.('tick') }
        if (p === to && near) ex.sound?.('click')
      } else if (p === 1 && typed < full) {
        typed = Math.min(full, typed + dt * 55)
        if ((since += dt) > 1 / 15 || typed === full) { since = 0; caption.paint() }
      }
    },
    action: {
      label: () => (to ? 'Show the photo again' : 'Look at the lowest bits'),
      run() {
        to = 1 - to
        if (!to && typed) { typed = 0; caption.paint() }
      },
    },
    status: () => (to ? `A scanning bar shows the lowest bit of every colour in the photo. The top ${rows} rows hold a hidden message that begins: ${open}` : 'The photo is shown as it looks. It is carrying a hidden message.'),
  }
  return ex
}
export default build
