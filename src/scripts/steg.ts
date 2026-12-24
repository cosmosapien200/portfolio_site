// Hides text in the lowest bit of each red, green and blue value.
// Layout: "SC", a 32-bit length, then UTF-8 bytes. Alpha is never touched.
const HEAD = 6
export const capacity = (pixels: number) => Math.floor((pixels * 3) / 8) - HEAD
const slot = (bit: number) => Math.floor(bit / 3) * 4 + (bit % 3)

export function hide(data: Uint8ClampedArray, text: string): Uint8ClampedArray<ArrayBuffer> {
  const body = new TextEncoder().encode(text)
  if (body.length > capacity(data.length / 4)) throw new RangeError('too long')
  const bytes = new Uint8Array(HEAD + body.length)
  bytes.set([0x53, 0x43])
  new DataView(bytes.buffer).setUint32(2, body.length)
  bytes.set(body, HEAD)
  const out = new Uint8ClampedArray(data)
  for (let i = 0; i < bytes.length * 8; i++) out[slot(i)] = (out[slot(i)] & 254) | ((bytes[i >> 3] >> (7 - (i & 7))) & 1)
  return out
}

export function reveal(data: Uint8ClampedArray): string | null {
  const read = (from: number, n: number) => {
    const out = new Uint8Array(n)
    for (let i = 0; i < n * 8; i++) out[i >> 3] |= (data[slot(from * 8 + i)] & 1) << (7 - (i & 7))
    return out
  }
  if (data.length / 4 < HEAD * 3) return null
  const head = read(0, HEAD)
  if (head[0] !== 0x53 || head[1] !== 0x43) return null
  const n = new DataView(head.buffer).getUint32(2)
  return n > capacity(data.length / 4) ? null : new TextDecoder().decode(read(HEAD, n))
}
