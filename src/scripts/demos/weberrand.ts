import { $ } from '../lib'
export default (root: HTMLElement) => {
  const btn = $<HTMLButtonElement>(root, 'button'), status = $(root, '[role=status]')
  const lanes = [...root.querySelectorAll('li')].map((li) => ({
    s: Number(li.dataset.s), tok: Number(li.dataset.tok), bar: $(li, 'i'), time: $(li, '[data-time]'), tokens: $(li, '[data-tokens]'),
  }))
  const longest = Math.max(...lanes.map((l) => l.s))
  btn.addEventListener('click', () => {
    btn.disabled = true
    status.textContent = ''
    const start = performance.now()
    const tick = () => {
      const t = (performance.now() - start) / 1000
      for (const l of lanes) {
        const k = Math.min(1, t / l.s)
        l.bar.style.width = `${((k * l.s) / longest) * 100}%`
        l.time.textContent = `${(k * l.s).toFixed(2)} s`
        l.tokens.textContent = `${Math.round(k * l.tok).toLocaleString('en-US')} prompt tokens`
      }
      if (t < longest) return requestAnimationFrame(tick)
      btn.disabled = false
      btn.textContent = 'Race again'
      status.textContent = 'Direct steps finished about 5 times sooner than the usual loop.'
    }
    tick()
  })
}
