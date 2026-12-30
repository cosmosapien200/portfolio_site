// Every sound is synthesised here, so there is nothing to download. Off until the visitor asks for it.
import type { Station } from '../data/hall'

export function makeAudio() {
  let ctx: AudioContext | undefined, master: GainNode, noise: AudioBuffer, body: GainNode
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
    // The visitor's own sounds: heard directly, plus a quiet echo off the concrete.
    body = ctx.createGain()
    body.connect(master)
    const room = ctx.createConvolver(), wet = ctx.createGain()
    const tail = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.1), ctx.sampleRate)
    for (const c of [0, 1]) {
      const e = tail.getChannelData(c)
      for (let i = 0, y = 0; i < e.length; i++) e[i] = y += ((Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate / 0.2) - y) * 0.35
    }
    room.buffer = tail
    wet.gain.value = 0.3
    body.connect(room).connect(wet).connect(master)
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
    listener(x: number, y: number, z: number, yaw: number) {
      if (!on || !ctx) return
      const l = ctx.listener
      if (!l.positionX) { l.setPosition(x, y, z); l.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0); return }
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z
      l.forwardX.value = -Math.sin(yaw); l.forwardY.value = 0; l.forwardZ.value = -Math.cos(yaw)
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0
    },
    /** Heel, then sole. Left and right differ a little, and no two steps are the same. */
    footstep(k: number, running = false) {
      if (!on || !ctx) return
      const v = (running ? 1.35 : 1) * (0.85 + Math.random() * 0.3), f = (k % 2 ? 1.08 : 0.95) * (0.94 + Math.random() * 0.12)
      thump(body, 105 * f, 0.08, 0.3 * v)
      puff(body, 1500 * f, 0.035, 1.1 * v)
      puff(body, 620 * f, 0.09, 0.8 * v, running ? 0.035 : 0.06)
    },
    /** A shoe pushing off, and cloth moving. */
    jump() {
      if (!on || !ctx) return
      puff(body, 1100, 0.07, 1.2)
      puff(body, 480, 0.24, 0.7, 0.03)
      thump(body, 130, 0.09, 0.22)
    },
    /** Both feet, not quite together. */
    land() {
      if (!on || !ctx) return
      thump(body, 74, 0.2, 0.7)
      puff(body, 1300, 0.045, 1.6)
      puff(body, 520, 0.14, 1.4, 0.028)
    },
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
