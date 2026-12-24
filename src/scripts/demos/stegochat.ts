import { $ } from '../lib'
import { capacity, hide, reveal } from '../steg'

export default (root: HTMLElement) => {
  const canvas = $<HTMLCanvasElement>(root, 'canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!
  const text = $<HTMLTextAreaElement>(root, 'textarea'), status = $(root, '[role=status]')
  const btn = (n: string) => $<HTMLButtonElement>(root, `[data-${n}]`)
  let original: ImageData, secret: ImageData | null = null

  const img = new Image()
  img.onload = () => {
    c.drawImage(img, 0, 0, canvas.width, canvas.height)
    original = c.getImageData(0, 0, canvas.width, canvas.height)
  }
  img.src = canvas.dataset.src!

  const showDiff = (on: boolean) => {
    btn('diff').setAttribute('aria-pressed', String(on))
    btn('diff').textContent = on ? 'Show the photo' : 'Show changes'
    if (!secret) return
    if (!on) return c.putImageData(secret, 0, 0)
    const d = new ImageData(canvas.width, canvas.height)
    let n = 0
    for (let i = 0; i < d.data.length; i++) {
      const same = secret.data[i] === original.data[i]
      d.data[i] = i % 4 === 3 ? 255 : same ? 18 : 255
      if (!same) n++
    }
    c.putImageData(d, 0, 0)
    status.textContent = `${n.toLocaleString('en-US')} colour values changed, each by 1 out of 255. They start in the top left corner.`
  }
  btn('hide').addEventListener('click', () => {
    if (!original) return
    const max = capacity(canvas.width * canvas.height)
    try {
      secret = new ImageData(hide(original.data, text.value), canvas.width, canvas.height)
    } catch {
      status.textContent = `That is too long. This photo holds ${max.toLocaleString('en-US')} bytes.`
      return
    }
    showDiff(false)
    text.value = ''
    for (const n of ['read', 'diff', 'save']) btn(n).disabled = false
    status.textContent = 'Hidden. The photo above now carries your message. Can you tell?'
  })
  btn('read').addEventListener('click', () => { if (secret) status.textContent = `The photo says: “${reveal(secret.data)}”` })
  btn('diff').addEventListener('click', () => showDiff(btn('diff').getAttribute('aria-pressed') !== 'true'))
  btn('save').addEventListener('click', () => {
    if (!secret) return
    showDiff(false)
    canvas.toBlob((b) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b!)
      a.download = 'ordinary-photo.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }, 'image/png')
  })
  const file = $<HTMLInputElement>(root, 'input[type=file]')
  file.addEventListener('change', async () => {
    const f = file.files?.[0]
    if (!f) return
    try {
      const b = await createImageBitmap(f, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
      const o = new OffscreenCanvas(b.width, b.height).getContext('2d')!
      o.drawImage(b, 0, 0)
      const found = reveal(o.getImageData(0, 0, b.width, b.height).data)
      status.textContent = found === null ? 'No message found in that image.' : `That image says: “${found}”`
    } catch { status.textContent = 'That file could not be opened as an image.' }
    file.value = ''
  })
}
