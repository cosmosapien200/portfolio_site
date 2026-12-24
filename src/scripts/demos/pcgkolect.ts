import { $, loop, palette, surface } from '../lib'
import { heart, noise } from '../signal'

const RATE = 400, RR = 0.84, KEEP = 9
export default (root: HTMLElement) => {
  const motion = $<HTMLInputElement>(root, '[data-in=motion]'), room = $<HTMLInputElement>(root, '[data-in=room]')
  const state = $(root, '[data-state]'), count = $(root, '[data-count]')
  let owed = 0 // part of a sample not taken yet, so the picture still moves between samples
  let n = 0, good = 0, bad = 0, run = 0
  let samples: number[] = []
  let verdicts: { beat: number; ok: boolean }[] = []

  const sample = () => {
    const t = n / RATE, b = Math.floor(t / RR)
    const m = Number(motion.value) / 100, r = Number(room.value) / 100
    const sway = Math.sin(t * 9.1) * 0.6 + Math.sin(t * 23.7 + 1) * 0.4
    samples.push(heart(t - b * RR, RR) + m * (sway * 0.75 + noise(t * 0.4) * 0.5) + r * noise(t * 2.2 + 50) * 0.8)
    n++
    if (Math.floor(n / RATE / RR) > b) judge(b)
  }
  // A usable beat is quiet in diastole, where a healthy recording has almost nothing.
  const judge = (b: number) => {
    const end = samples.length, len = Math.round(RR * RATE)
    let e = 0, k = 0
    for (let i = Math.round(len * 0.66); i < len * 0.98; i++) { const v = samples[end - len + i] ?? 0; e += v * v; k++ }
    const ok = Math.sqrt(e / k) < 0.16
    verdicts.push({ beat: b, ok })
    if (ok) good++; else bad++
    const was = run >= 3
    run = ok ? run + 1 : 0
    // The real device starts by itself after two seconds of usable beats.
    const now = run >= 3
    if (now !== was || b < 1) state.textContent = now ? 'Recording' : ok ? 'Waiting for 2 seconds of usable beats' : 'Paused: signal is not usable'
    else if (!ok) state.textContent = 'Paused: signal is not usable'
    else if (!now) state.textContent = 'Waiting for 2 seconds of usable beats'
    count.textContent = `${good} kept, ${bad} rejected`
  }
  const draw = surface($(root, 'canvas'), (c, w, h) => {
    const p = palette(), speed = Math.max(60, w / 7), mid = h * 0.54, amp = h * 0.27
    const t1 = (n - 1 + owed) / RATE, t0 = t1 - w / speed
    const x = (t: number) => (t - t0) * speed
    for (const v of verdicts) {
      const a = x(v.beat * RR), bw = RR * speed
      if (a + bw < 0) continue
      c.fillStyle = c.strokeStyle = v.ok ? p.blue : p.muted
      c.globalAlpha = v.ok ? 0.14 : 0.1
      c.fillRect(a + 2, 0, bw - 4, h)
      c.globalAlpha = 1
      c.font = "600 14px 'Archivo Variable', sans-serif"
      c.textAlign = 'center'
      c.fillText(v.ok ? 'Kept' : 'Rejected', a + bw / 2, 20)
    }
    c.beginPath()
    const off = n - samples.length
    for (let i = Math.max(0, Math.floor(t0 * RATE) - off); i < samples.length; i++)
      c.lineTo(x((i + off) / RATE), mid - Math.max(-1.6, Math.min(1.6, samples[i])) * amp)
    c.strokeStyle = p.wire
    c.lineWidth = 2.5
    c.lineJoin = 'round'
    c.stroke()
  })
  const advance = (s: number) => {
    for (let i = Math.round(s * RATE); i > 0; i--) sample()
    samples = samples.slice(-KEEP * RATE)
    verdicts = verdicts.slice(-14)
    draw()
  }
  // Time passes at one steady rate. The sliders change the signal, never its speed.
  const pause = $<HTMLButtonElement>(root, '[data-pause]')
  let paused = false
  advance(6)
  loop(root, (dt) => {
    if (paused) return
    owed += dt * RATE
    const whole = Math.floor(owed)
    owed -= whole
    advance(whole / RATE)
  }, true)
  pause.addEventListener('click', () => {
    paused = !paused
    pause.textContent = paused ? 'Play' : 'Pause'
  })
}
