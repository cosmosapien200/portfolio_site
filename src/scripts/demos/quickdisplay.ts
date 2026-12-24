import { $, loop, palette, surface } from '../lib'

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
  const led = $<HTMLCanvasElement>(root, '[data-led]'), input = $<HTMLInputElement>(root, 'input[type=text]')
  const pick = $<HTMLInputElement>(root, 'input[type=range]'), hex = $(root, '[data-hex]'), status = $(root, '[role=status]')
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-show]')]
  let mode = 'cpu', cols: number[] = [], x = 0, age = 0, clock = 4.2, load = 37

  const scrolling = () => cols.length - 1 > 32
  const offset = () => (scrolling() ? Math.floor(x) : -Math.max(0, Math.floor((33 - cols.length) / 2)))
  const lit = (col: number, row: number) => ((cols[col + offset()] ?? 0) >> row) & 1
  // The picked row: which of the four modules, and which of its eight rows.
  const target = () => ({ module: Number(pick.value) >> 3, row: Number(pick.value) & 7 })
  const word = () => {
    const { module, row } = target()
    let data = 0
    for (let b = 0; b < 8; b++) data = (data << 1) | lit(module * 8 + b, row)
    return ((row + 1) << 8) | data
  }

  const drawLed = surface(led, (c, w) => {
    const cell = w / 32, t = target()
    for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) {
      const on = lit(i, j), cx = (i + 0.5) * cell, cy = (j + 0.5) * cell
      if (on) {
        c.globalAlpha = 0.25; c.fillStyle = '#ff2a1a'
        c.beginPath(); c.arc(cx, cy, cell * 0.62, 0, 7); c.fill(); c.globalAlpha = 1
      }
      c.fillStyle = on ? '#f0170c' : '#c9cbd4'
      c.beginPath(); c.arc(cx, cy, cell * (on ? 0.4 : 0.3), 0, 7); c.fill()
    }
    c.strokeStyle = '#1f4e9e'; c.lineWidth = 2
    c.beginPath(); c.roundRect(t.module * 8 * cell + 1, t.row * cell + 1, 8 * cell - 2, cell - 2, 4); c.stroke()
  })
  // The three wires, in the order the driver moves them: set data, clock up, clock down.
  const drawWave = surface($<HTMLCanvasElement>(root, '[data-wave]'), (c, w, h) => {
    const p = palette(), v = word(), { module } = target()
    const x0 = 44, bit = (w - x0 - 14) / 16, high = 24
    const y = [38, 84, 130]
    const line = (color: string, pts: [number, number][]) => {
      c.beginPath(); pts.forEach((q) => c.lineTo(...q)); c.strokeStyle = color; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke()
    }
    c.font = "600 13px 'Archivo Variable', sans-serif"
    c.textBaseline = 'middle'; c.fillStyle = p.muted
    ;['CS', 'CLK', 'DATA'].forEach((n, i) => c.fillText(n, 0, y[i] - high / 2))
    const end = x0 + bit * 16
    // Four words share one chip-select pulse, one for each chained module.
    line(p.text, [...(module === 0 ? [[x0 - 6, y[0] - high], [x0 - 2, y[0] - high]] as [number, number][] : []), [x0 - 2, y[0]], [end + 4, y[0]],
      ...(module === 3 ? [[end + 4, y[0] - high], [end + 12, y[0] - high]] as [number, number][] : [])])
    const clk: [number, number][] = [[x0, y[1]]], data: [number, number][] = []
    c.textAlign = 'center'
    for (let i = 0; i < 16; i++) {
      const b = (v >> (15 - i)) & 1, a = x0 + i * bit
      clk.push([a + bit * 0.4, y[1]], [a + bit * 0.4, y[1] - high], [a + bit * 0.8, y[1] - high], [a + bit * 0.8, y[1]])
      data.push([a, y[2] - b * high], [a + bit, y[2] - b * high])
      c.font = "500 13px 'JetBrains Mono Variable', monospace"
      c.fillStyle = i < 8 ? p.blue : p.wire
      c.fillText(String(b), a + bit / 2, y[2] + 16)
    }
    line(p.muted, [...clk, [end, y[1]]])
    line(p.blue, data.slice(0, 17)); line(p.wire, data.slice(16))
    c.font = "600 13px 'Archivo Variable', sans-serif"
    c.fillStyle = p.blue; c.fillText('which row', x0 + bit * 4, h - 12)
    c.fillStyle = p.wire; c.fillText('which LEDs', x0 + bit * 12, h - 12)
    c.textAlign = 'left'
  })
  const draw = () => {
    drawLed(); drawWave()
    const { module, row } = target()
    hex.textContent = `0x${word().toString(16).toUpperCase().padStart(4, '0')}`
    pick.setAttribute('aria-valuetext', `Module ${module + 1}, row ${row + 1}`)
  }
  const show = (text: string) => { cols = columns(text); x = -32; led.setAttribute('aria-label', `LED matrix showing ${text}`); draw() }
  const reading = () => {
    if (mode === 'cpu') show(`${clock.toFixed(1)}G`)
    if (mode === 'gpu') show(`${Math.round(load)}%`)
    if (mode === 'ram') show('2133')
  }
  const say: Record<string, string> = {
    cpu: 'Watching the clock move while changing power settings.',
    gpu: 'Seeing whether the GPU is doing any work.',
    ram: 'Rated for 3600, running at 2133. XMP is off again.',
  }
  const select = (m: string) => {
    mode = m
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === m)))
    status.textContent = say[m] ?? ''
  }
  buttons.forEach((b) => b.addEventListener('click', () => { setPaused(false); select(b.dataset.show!); reading() }))
  $(root, 'form').addEventListener('submit', (e) => {
    e.preventDefault()
    setPaused(false)
    select('text')
    show(input.value.trim() || input.placeholder)
  })
  pick.addEventListener('input', draw)
  led.addEventListener('click', (e) => {
    const b = led.getBoundingClientRect()
    const col = Math.floor(((e.clientX - b.left) / b.width) * 4), row = Math.floor(((e.clientY - b.top) / b.height) * 8)
    pick.value = String(Math.min(3, Math.max(0, col)) * 8 + Math.min(7, Math.max(0, row)))
    draw()
  })
  const pause = $<HTMLButtonElement>(root, '[data-pause]')
  let paused = false
  const setPaused = (v: boolean) => { paused = v; pause.textContent = v ? 'Play' : 'Pause' }
  pause.addEventListener('click', () => setPaused(!paused))
  loop(root, (dt) => {
    if (paused) return
    age += dt
    if (age > 1.2 && (mode === 'cpu' || mode === 'gpu')) {
      age = 0
      clock = Math.min(4.7, Math.max(0.8, clock + (Math.random() - 0.5) * 1.6))
      load = Math.min(99, Math.max(3, load + (Math.random() - 0.5) * 30))
      reading()
    }
    if (scrolling()) {
      const before = Math.floor(x)
      x += dt * 18
      if (x > cols.length) x = -32
      if (Math.floor(x) !== before) draw()
    }
  }, true)
  select('cpu')
  reading()
}
