// Seeded value noise keeps the same constellations across refreshes and theme changes.
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const next = random(36)
const grid = Float32Array.from({ length: 65536 }, next)
const at = (x, y) => grid[(x & 255) + ((y & 255) << 8)]
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (t) => t * t * (3 - 2 * t)
const tau = Math.PI * 2
function noise(x, y) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = smooth(x - a),
    v = smooth(y - b)
  return mix(mix(at(a, b), at(a + 1, b), u), mix(at(a, b + 1), at(a + 1, b + 1), u), v)
}
function cloud(x, y, octaves = 6) {
  let f = 0,
    amp = 0.52
  for (let i = 0; i < octaves; i++) {
    f += amp * noise(x, y)
    const old = x
    x = 1.79 * x - 1.01 * y + 13
    y = 1.01 * old + 1.79 * y + 31
    amp *= 0.51
  }
  return f
}
function surface(w, h) {
  const canvas =
    typeof document === 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}
function glow(ctx, x, y, r, color, opacity = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'rgba(' + color + ',' + opacity + ')')
  g.addColorStop(1, 'rgba(' + color + ',0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function sparkle(ctx, x, y, size) {
  glow(ctx, x, y, size * 2.5, '255,167,119', 0.22)
  glow(ctx, x, y, size * 0.9, '255,188,148', 0.7)
  ctx.fillStyle = '#fff2d1'
  ctx.beginPath()
  ctx.moveTo(x, y - size)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    ctx.quadraticCurveTo(
      x + size * 0.055 * (Math.cos(a) + Math.sin(a)),
      y + size * 0.055 * (Math.sin(a) - Math.cos(a)),
      x + size * Math.cos(a),
      y + size * Math.sin(a),
    )
  }
  ctx.fill()
}

// Dust lanes in the background are computed at a lower resolution than the stars.
export function galaxy(w, h) {
  const ctx = surface(w, h),
    rand = random(9)
  const scale = Math.min(1, 900 / Math.max(w, h)),
    low = surface(Math.ceil(w * scale), Math.ceil(h * scale))
  const W = low.canvas.width,
    H = low.canvas.height,
    img = low.createImageData(W, H)
  for (let j = 0, i = 0; j < H; j++) {
    for (let k = 0; k < W; k++, i += 4) {
      const x = k / W,
        y = j / H,
        u = (x * W) / H
      const f = cloud(u * 3.7, y * 3.7),
        t = cloud(11 + u * 8 + 1.3 * f, 18 + y * 8 - 0.8 * f)
      const dy = y - 0.64 + 0.68 * (x - 0.5) + (f - 0.5) * 0.35
      const band = Math.exp(-Math.abs(dy) * 5) * smooth(clamp((x - 0.12) * 1.55))
      const density = Math.max(0, (f * 0.47 + t * 0.53 - 0.3) * band * 3)
      const ink = 8 + 16 * f + 12 * t
      const light = clamp((f - 0.33) * 3)
      const grain = rand() * 5
      img.data[i] = 4 + ink * 0.31 + density * (56 + 100 * light) + grain
      img.data[i + 1] = 4 + ink * 0.26 + density * (38 + 46 * light) + grain
      img.data[i + 2] = 13 + ink * 0.58 + density * 108 + grain
      img.data[i + 3] = 255
    }
  }
  low.putImageData(img, 0, 0)
  ctx.drawImage(low.canvas, 0, 0, w, h)
  const unit = Math.max(0.75, Math.min(w / 1200, h / 690))
  for (let i = 0; i < Math.min(18000, (w * h) / 110); i++) {
    const x = rand(),
      y = i % 2 ? rand() : 0.64 - 0.68 * (x - 0.5) + (rand() + rand() + rand() - 1.5) * 0.25
    const r = rand() ** 6
    ctx.fillStyle = i % 3 ? '#fff2eb' : '#acbeff'
    ctx.globalAlpha = (0.11 + rand() * 0.79) * (0.55 + x * 0.42)
    ctx.beginPath()
    ctx.arc(x * w, y * h, (0.28 + r * 0.96) * unit, 0, tau)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 38; i++) {
    const x = rand(),
      y = rand(),
      size = 2 + rand() ** 3 * 9
    const nearText = w < h ? y < 0.53 : x < 0.48 && x > 0.06 && y < 0.84
    sparkle(ctx, x * w, y * h, nearText ? 2 * unit : size * unit)
  }
  return ctx.canvas
}

// Orthographic projection of a sphere. Lighting depends on the surface normal.
// A turbulent latitude map forms cloud belts, with finer ripples at the poles.
function sphere(diameter) {
  const ctx = surface(diameter, diameter),
    img = ctx.createImageData(diameter, diameter),
    rand = random(21)
  const ramp = [
    [16, 13, 35],
    [37, 23, 56],
    [80, 48, 90],
    [148, 86, 118],
    [201, 128, 133],
    [248, 174, 137],
    [255, 208, 166],
    [255, 235, 205],
  ]
  for (let j = 0, i = 0; j < diameter; j++)
    for (let k = 0; k < diameter; k++, i += 4) {
      const x = ((k + 0.5) * 2) / diameter - 1,
        y = ((j + 0.5) * 2) / diameter - 1,
        r2 = x * x + y * y
      if (r2 > 1) continue
      const z = Math.sqrt(1 - r2)
      const u = Math.atan2(x, z),
        v = Math.asin(y)
      const swirls = cloud(u * 2 + 9, v * 3.2 + 4, 5)
      const lat = v + 0.13 * swirls + 0.025 * noise(u * 5, v * 14)
      const gas =
        cloud(2 * u, lat * 28, 5) * 0.48 +
        noise(u * 0.65, lat * 9) * 0.24 +
        noise(u * 0.3, lat * 60) * 0.13 +
        noise(u * 4, lat * 260) * 0.15
      const light = clamp(-0.31 * x - 0.91 * y + 0.22 * z)
      const limb = (1 - z) ** 3
      const dusk = clamp((0.4 - 0.39 * x - 0.7 * y) * 2)
      const band = clamp(0.07 + 0.81 * light + (gas - 0.5) * (0.26 + light * 0.56) + limb * 0.22) * 6.99
      const index = Math.floor(band)
      const grain = (rand() - 0.5) * (5 + 8 * light)
      for (let c = 0; c < 3; c++) {
        const val = mix(ramp[index][c], ramp[index + 1][c], band - index)
        img.data[i + c] = val + grain + limb * (42 + 85 * dusk) + (c === 2 ? 16 * (1 - light) * z : 0)
      }
      img.data[i + 3] = clamp((1 - r2) * diameter * 0.3) * 255
    }
  ctx.putImageData(img, 0, 0)
  return ctx.canvas
}
export function planet() {
  const ctx = surface(1800, 1200),
    rand = random(19),
    R = 365
  ctx.translate(900, 600)
  ctx.rotate(-0.34)
  ctx.globalCompositeOperation = 'lighter'
  glow(ctx, -115, -104, 535, '221,103,153', 0.44)
  glow(ctx, -163, -265, 332, '255,161,97', 0.61)
  function rings(front) {
    ctx.save()
    ctx.scale(1, 0.225)
    for (let i = 0; i < 540; i++) {
      const ratio = i / 540
      const r = R * (1.22 + ratio * 0.92)
      const strength =
        (0.25 + 0.75 * Math.sin(ratio * Math.PI)) * (ratio > 0.62 && ratio < 0.658 ? 0.1 : 1)
      ctx.globalAlpha = (0.05 + 0.42 * rand()) * strength
      ctx.lineWidth = 0.7 + rand() * 2
      ctx.strokeStyle = rand() > 0.5 ? '#ffba8e' : '#dfa6c4'
      ctx.beginPath()
      ctx.arc(0, 0, r, front ? 0 : Math.PI, front ? Math.PI : tau)
      ctx.stroke()
    }
    ctx.restore()
    ctx.strokeStyle = '#ffd4aa70'
    ctx.lineWidth = 1.4
    for (const r of [1.17, 1.4, 1.79, 2.17, 2.31]) {
      ctx.beginPath()
      ctx.ellipse(0, 0, r * R, r * R * 0.225, 0, front ? 0 : Math.PI, front ? Math.PI : tau)
      ctx.stroke()
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  rings(false)
  ctx.drawImage(sphere(2 * R), -R, -R)
  ctx.beginPath()
  ctx.arc(0, 0, R, 0, tau)
  const edge = ctx.createLinearGradient(0, -R, 0, R)
  edge.addColorStop(0, '#fff0bd')
  edge.addColorStop(0.45, '#ffba9e77')
  edge.addColorStop(1, '#8578ff33')
  ctx.strokeStyle = edge
  ctx.lineWidth = 2
  ctx.stroke()
  rings(true)
  ctx.globalCompositeOperation = 'screen'
  glow(ctx, -144, -334, 137, '255,159,76', 0.52)
  sparkle(ctx, -144, -334, 41)
  return ctx.canvas
}

if (typeof document === 'undefined') {
  self.onmessage = ({ data: { width, height, includePlanet } }) => {
    const stars = galaxy(width, height).transferToImageBitmap()
    self.postMessage({ stars }, [stars])
    if (includePlanet) {
      const atlas = planet().transferToImageBitmap()
      self.postMessage({ atlas }, [atlas])
    }
  }
}
