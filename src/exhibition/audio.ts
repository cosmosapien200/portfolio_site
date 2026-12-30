// Every sound is synthesised here, so there is nothing to download. Off until the visitor asks for it.
import type { Station } from '../data/hall'

export function makeAudio() {
  let ctx: AudioContext | undefined, master: GainNode, noise: AudioBuffer
  let on = false
  const start = () => {
    if (ctx) return
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    let b = 0
    for (let i = 0; i < d.length; i++) d[i] = b = b * 0.985 + (Math.random() * 2 - 1) * 0.09
    // Air moving through a big room.
    const air = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain()
    air.buffer = noise; air.loop = true
    low.type = 'lowpass'; low.frequency.value = 260
    g.gain.value = 0.16
    air.connect(low).connect(g).connect(master)
    air.start()
  }
  const place = (x: number, y: number, z: number) => {
    const p = ctx!.createPanner()
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.2; p.rolloffFactor = 1.7
    p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z
    p.connect(master)
    return p
  }
  const thump = (to: AudioNode, f: number, len: number, vol: number, type: OscillatorType = 'sine') => {
    const t = ctx!.currentTime, o = ctx!.createOscillator(), g = ctx!.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + len)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(to)
    o.start(t); o.stop(t + len + 0.02)
  }
  const puff = (to: AudioNode, f: number, len: number, vol: number, at = 0) => {
    const t = ctx!.currentTime + at, s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain()
    s.buffer = noise
    b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.8
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    s.connect(b).connect(g).connect(to)
    s.start(t, Math.random()); s.stop(t + len + 0.02)
  }
  return {
    set(v: boolean) {
      on = v
      if (v) { start(); ctx!.resume() }
      if (ctx) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.15)
      if (ctx && !v) setTimeout(() => { if (!on) ctx!.suspend() }, 700)
    },
    listener(x: number, z: number, yaw: number) {
      if (!on || !ctx) return
      const l = ctx.listener
      if (!l.positionX) { l.setPosition(x, 1.65, z); l.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0); return }
      l.positionX.value = x; l.positionY.value = 1.65; l.positionZ.value = z
      l.forwardX.value = -Math.sin(yaw); l.forwardY.value = 0; l.forwardZ.value = -Math.cos(yaw)
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0
    },
    footstep(k: number) { if (on && ctx) { puff(master, 420 + (k % 2) * 90, 0.09, 0.5); thump(master, 78, 0.07, 0.12) } },
    at(s: Station) {
      return (name: 'lub' | 'dub' | 'tick' | 'shutter' | 'click') => {
        if (!on || !ctx) return
        const p = place(s.at[0], 1.3, s.at[1])
        if (name === 'lub') thump(p, 62, 0.17, 1)
        if (name === 'dub') thump(p, 88, 0.11, 0.7)
        if (name === 'tick') thump(p, 900, 0.025, 0.1, 'square')
        if (name === 'click') puff(p, 2600, 0.03, 0.9)
        if (name === 'shutter') { puff(p, 3200, 0.035, 1.1); puff(p, 2400, 0.05, 0.9, 0.07) }
        setTimeout(() => p.disconnect(), 700)
      }
    },
  }
}
