// Draw expensive textures off the main thread. Cache the planet between routes.
let atlas, worker, pendingWidth, pendingHeight
let fallback =
  !window.Worker || !window.OffscreenCanvas || !OffscreenCanvas.prototype.transferToImageBitmap
function paint({ stars, atlas: planet }) {
  if (planet) atlas = planet
  if (stars) {
    if (stars.width === pendingWidth && stars.height === pendingHeight) {
      const canvas = document.querySelector('#cosmos')
      canvas.width = stars.width
      canvas.height = stars.height
      canvas.getContext('2d').drawImage(stars, 0, 0)
    }
    stars.close?.()
  }
  const scene = document.querySelector('.planet')
  if (atlas && scene) {
    scene.getContext('2d').drawImage(atlas, 0, 0)
    scene.classList.add('ready')
  }
}
async function drawFallback() {
  fallback = true
  worker?.terminate()
  worker = null
  const renderer = await import('./renderer.js')
  paint({ stars: renderer.galaxy(pendingWidth, pendingHeight), atlas: atlas || renderer.planet() })
}
export function drawSpace() {
  const density = Math.min(1.6, devicePixelRatio, 2200 / Math.max(innerWidth, innerHeight))
  const width = Math.max(1, Math.round(innerWidth * density))
  const height = Math.max(1, Math.round(innerHeight * density))
  if (width === pendingWidth && height === pendingHeight) {
    paint({})
    return
  }
  pendingWidth = width
  pendingHeight = height
  if (fallback) {
    drawFallback()
    return
  }
  try {
    const includePlanet = !worker
    if (!worker) {
      worker = new Worker(new URL('./renderer.js', import.meta.url), { type: 'module' })
      worker.onmessage = (e) => paint(e.data)
      worker.onerror = drawFallback
    }
    worker.postMessage({ width, height, includePlanet })
  } catch {
    drawFallback()
  }
}
let resize
window.addEventListener('resize', () => {
  clearTimeout(resize)
  resize = setTimeout(drawSpace, 180)
})
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || reduced.matches) return
  const layer = document.querySelector('.world')
  if (!layer) return
  layer.style.setProperty('--dx', (e.clientX / innerWidth - 0.5) * 18 + 'px')
  layer.style.setProperty('--dy', (e.clientY / innerHeight - 0.5) * 14 + 'px')
})
