// An illustrative heart sound. Each beat is two short bursts: S1, then a shorter, higher S2.
// The pitch is lowered so the shape can be seen on a screen.
const burst = (t: number, at: number, width: number, freq: number, amp: number) =>
  amp * Math.exp(-(((t - at) / width) ** 2)) * Math.sin((t - at) * freq)

const S1 = 0.12
const s2At = (rr: number) => S1 + 0.33 * Math.sqrt(rr)

/** Signal at t seconds into a beat that lasts rr seconds. Roughly -1 to 1. */
export const heart = (t: number, rr: number) => burst(t, S1, 0.052, 92, 1) + burst(t, s2At(rr), 0.034, 128, 0.68)

/** Repeatable noise, roughly -1 to 1. */
export const noise = (t: number) => {
  const h = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }
  const x = t * 90, i = Math.floor(x), f = x - i
  return h(i) * (1 - f) + h(i + 1) * f
}

export type Label = 'S1' | 'systole' | 'S2' | 'diastole'
export const labelAt = (t: number, rr: number): Label => {
  const s2 = s2At(rr)
  if (Math.abs(t - S1) < 0.075) return 'S1'
  if (Math.abs(t - s2) < 0.055) return 'S2'
  return t > S1 && t < s2 ? 'systole' : 'diastole'
}

// The rhythm the visitor taps in the hero, reused by the journey below it.
export const rhythm = { bpm: 72, tapped: false }
export const setBpm = (bpm: number) => {
  rhythm.bpm = bpm
  rhythm.tapped = true
  dispatchEvent(new Event('rhythm'))
}
