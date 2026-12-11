/**
 * Generates resources/icon.png and build/icon.png without any dependencies.
 * Draws a rounded amber notebook with a dark spine and two page lines,
 * supersampled 4x for smooth edges, then encodes a PNG by hand.
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const SIZE = 512
const SS = 4
const W = SIZE * SS

const px = new Float32Array(W * W * 4)

const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16)
]

function blend(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= W || a <= 0) return
  const i = (y * W + x) * 4
  const sa = Math.min(1, a)
  px[i] = px[i] * (1 - sa) + r * sa
  px[i + 1] = px[i + 1] * (1 - sa) + g * sa
  px[i + 2] = px[i + 2] * (1 - sa) + b * sa
  px[i + 3] = Math.min(1, px[i + 3] + sa)
}

/** distance to a rounded rectangle centred in W x W */
function roundRectSDF(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r
  const qy = Math.abs(y - cy) - hh + r
  const ox = Math.max(qx, 0)
  const oy = Math.max(qy, 0)
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r
}

function fillRoundRect(cx, cy, hw, hh, r, color, alpha = 1) {
  const [rr, gg, bb] = hex(color)
  const x0 = Math.max(0, Math.floor(cx - hw - 2))
  const x1 = Math.min(W - 1, Math.ceil(cx + hw + 2))
  const y0 = Math.max(0, Math.floor(cy - hh - 2))
  const y1 = Math.min(W - 1, Math.ceil(cy + hh + 2))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = roundRectSDF(x + 0.5, y + 0.5, cx, cy, hw, hh, r)
      const a = Math.max(0, Math.min(1, 0.5 - d))
      if (a > 0) blend(x, y, rr, gg, bb, a * alpha)
    }
  }
}

// cover
fillRoundRect(W / 2, W / 2, W * 0.44, W * 0.46, W * 0.12, '#e8a33d')
// spine
fillRoundRect(W * 0.215, W * 0.5, W * 0.055, W * 0.415, W * 0.045, '#2b2117')
// page lines
fillRoundRect(W * 0.575, W * 0.335, W * 0.24, W * 0.026, W * 0.026, '#2b2117', 0.9)
fillRoundRect(W * 0.575, W * 0.5, W * 0.24, W * 0.026, W * 0.026, '#2b2117', 0.9)
fillRoundRect(W * 0.5, W * 0.665, W * 0.145, W * 0.026, W * 0.026, '#2b2117', 0.55)
// bookmark notch
fillRoundRect(W * 0.735, W * 0.115, W * 0.05, W * 0.13, W * 0.012, '#f7d9a0', 0.95)

// downsample
const out = Buffer.alloc(SIZE * SIZE * 4)
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let r = 0
    let g = 0
    let b = 0
    let a = 0
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const i = ((y * SS + sy) * W + (x * SS + sx)) * 4
        const pa = px[i + 3]
        r += px[i] * pa
        g += px[i + 1] * pa
        b += px[i + 2] * pa
        a += pa
      }
    }
    const o = (y * SIZE + x) * 4
    const n = SS * SS
    if (a < 1e-6) {
      out[o + 3] = 0
    } else {
      out[o] = Math.round(r / a)
      out[o + 1] = Math.round(g / a)
      out[o + 2] = Math.round(b / a)
      out[o + 3] = Math.round((a / n) * 255)
    }
  }
}

// --- PNG encoding -----------------------------------------------------------
const crcTable = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0
  out.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4)
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])

mkdirSync(join(root, 'resources'), { recursive: true })
mkdirSync(join(root, 'build'), { recursive: true })
writeFileSync(join(root, 'resources', 'icon.png'), png)
writeFileSync(join(root, 'build', 'icon.png'), png)
console.log('wrote resources/icon.png and build/icon.png', png.length, 'bytes')
