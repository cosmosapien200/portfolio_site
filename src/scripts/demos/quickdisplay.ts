import { $, loop, reduced, surface } from '../lib'

// 5x7 font: five column bytes per character, lowest bit at the top.
const raw = `A7E1111117E B7F49494936 C3E41414122 D7F4141221C E7F49494941 F7F09090901 G3E4149497A H7F0808087F I00417F4100 J2040413F01
K7F08142241 L7F40404040 M7F020C027F N7F0408107F O3E4141413E P7F09090906 Q3E4151215E R7F09192946 S4649494931 T01017F0101 U3F4040403F
V1F2040201F W3F4038403F X6314081463 Y0708700807 Z6151494543 03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539
63C4A494930 70171090503 83649494936 9064949291E !00005F0000 ?0201510906 .0060600000 ,0050300000 :0036360000 -0808080808 +08083E0808
/2010080402 '0005030000 "0007000700 (001C224100 )0041221C00 &3649552250 #147F147F14 @324979413E =1414141414 <0814224100 >0041221408 *14083E0814 %2313086462 $242A7F2A12`
const font: Record<string, number[]> = { ' ': [0, 0, 0] }
for (const g of raw.split(/\s+/)) font[g[0]] = [1, 3, 5, 7, 9].map((i) => parseInt(g.slice(i, i + 2), 16))
const columns = (s: string) => [...s.toUpperCase()].flatMap((ch) => [...(font[ch] ?? font['?']), 0])

export default (root: HTMLElement) => {
  const canvas = $<HTMLCanvasElement>(root, 'canvas'), input = $<HTMLInputElement>(root, 'input')
  let message: number[] | null = null, x = 0, shake = 0, shown = ''
  const time = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })

  const draw = surface(canvas, (c, w) => {
    const cell = w / 32
    const cols = message ?? columns(shown)
    const fits = cols.length - 1 <= 32
    const off = message && !fits && !reduced.matches ? Math.floor(x) : -Math.max(0, Math.floor((32 - (cols.length - 1)) / 2))
    const jolt = shake > 0 ? Math.round(Math.sin(shake * 70)) : 0
    for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) {
      const on = ((cols[i + off + jolt] ?? 0) >> j) & 1
      const cx = (i + 0.5) * cell, cy = (j + 0.5) * cell
      if (on) {
        c.globalAlpha = 0.25; c.fillStyle = '#ff2a1a'
        c.beginPath(); c.arc(cx, cy, cell * 0.62, 0, 7); c.fill(); c.globalAlpha = 1
      }
      c.fillStyle = on ? '#f0170c' : '#c9cbd4'
      c.beginPath(); c.arc(cx, cy, cell * (on ? 0.4 : 0.3), 0, 7); c.fill()
    }
  })
  const tickClock = () => { const t = time(); if (t !== shown) { shown = t; if (!message) draw() } }
  tickClock()
  setInterval(tickClock, 1000)
  loop(root, (dt) => {
    if (shake > 0) { shake -= dt; draw() }
    if (message && message.length - 1 > 32) {
      const before = Math.floor(x)
      x += dt * 18
      if (x > message.length) x = -32
      if (Math.floor(x) !== before) draw()
    }
  })
  $(root, 'form').addEventListener('submit', (e) => {
    e.preventDefault()
    const text = input.value.trim() || input.placeholder
    message = columns(text)
    x = -32
    canvas.setAttribute('aria-label', `LED matrix showing: ${text}`)
    draw()
  })
  $(root, '[data-clock]').addEventListener('click', () => { message = null; canvas.setAttribute('aria-label', 'LED matrix showing the time in Chennai'); draw() })
  let audio: AudioContext | undefined
  $(root, '[data-buzz]').addEventListener('click', () => {
    audio ??= new AudioContext()
    for (const at of [0, 0.16]) {
      const o = audio.createOscillator(), g = audio.createGain()
      o.type = 'square'; o.frequency.value = 2300; g.gain.value = 0.03
      o.connect(g).connect(audio.destination)
      o.start(audio.currentTime + at); o.stop(audio.currentTime + at + 0.09)
    }
    if (!reduced.matches) shake = 0.35
  })
}
