// Soft suspended chords, synthesized locally. Audio only starts on an explicit click.
let context, chordTimer
const chords = [
  [146.83, 220, 277.18, 369.99],
  [123.47, 185, 220, 293.66],
  [98, 196, 246.94, 329.63],
  [110, 164.81, 220, 293.66],
]
export function soundOn() {
  return Boolean(context)
}
export async function toggleSound() {
  if (context) {
    clearInterval(chordTimer)
    const old = context
    context = null
    await old.close()
    return
  }
  const ac = new AudioContext()
  await ac.resume()
  context = ac
  let idx = 0
  function play() {
    const start = ac.currentTime
    chords[idx++ % chords.length].forEach((pitch, i) => {
      const osc = ac.createOscillator(),
        gain = ac.createGain(),
        t = start + i * 0.4
      osc.frequency.value = pitch
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.028, t + 2.1)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 9)
      osc.connect(gain).connect(ac.destination)
      osc.start(t)
      osc.stop(t + 9)
    })
  }
  play()
  chordTimer = setInterval(play, 6400)
}

// A short, playable, original music-box recording for the fictional demo.
export function sampleAudio() {
  const rate = 16000,
    count = rate * 8,
    buffer = new ArrayBuffer(44 + 2 * count),
    view = new DataView(buffer)
  const label = (offset, s) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)))
  label(0, 'RIFF')
  label(8, 'WAVEfmt ')
  label(36, 'data')
  for (const [offset, n] of [
    [4, 36 + 2 * count],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, count * 2],
  ])
    view.setUint32(offset, n, true)
  for (const [offset, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(offset, n, true)
  const pitches = [293.66, 440, 554.37, 659.25, 587.33, 440, 369.99, 293.66]
  for (let i = 0; i < count; i++) {
    let sum = 0
    pitches.forEach((pitch, j) => {
      const t = i / rate - j * 0.76
      if (t > 0) sum += Math.sin(Math.PI * 2 * pitch * t) * Math.min(1, t * 80) * Math.exp(-2 * t)
    })
    view.setInt16(44 + i * 2, sum * 10000, true)
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

// Returns a cleanup function so cancel, navigation and denied access release tracks.
export function voiceRecorder(form, report) {
  const button = form.querySelector('#record'),
    status = form.querySelector('#record-status')
  const file = form.elements.attachment,
    preview = form.querySelector('audio')
  let stream,
    recorder,
    timer,
    disposed = false,
    previewUrl
  const stopStream = () => stream?.getTracks().forEach((track) => track.stop())
  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    preview.removeAttribute('src')
    preview.hidden = true
    status.textContent = ''
  }
  file.onchange = () => {
    reset()
    if (file.files[0] && form.elements.kind.value === 'audio') {
      preview.src = previewUrl = URL.createObjectURL(file.files[0])
      preview.hidden = false
    }
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    button.hidden = true
    status.textContent =
      'Recording needs a supported browser on HTTPS or localhost. You can upload a file.'
  }
  function finish() {
    stopStream()
    clearInterval(timer)
    button.innerHTML = 'Record voice'
    file.disabled = form.elements.kind.disabled = form.querySelector('[type=submit]').disabled = false
  }
  button.onclick = async () => {
    if (recorder?.state === 'recording') {
      recorder.stop()
      return
    }
    try {
      button.disabled = form.elements.kind.disabled = form.querySelector('[type=submit]').disabled = true
      status.textContent = 'Allow microphone access to record.'
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (disposed) {
        stopStream()
        return
      }
      const type = ['audio/webm', 'audio/ogg', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t))
      if (!type) throw Error('Unsupported audio container')
      recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 96000 })
      const chunks = []
      recorder.onerror = () => {
        if (!disposed) report('Recording interrupted. Try again or upload a file.')
        finish()
      }
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onstop = () => {
        finish()
        if (disposed) return
        if (!chunks.length) {
          report('No audio recorded. Try again or upload a file.')
          return
        }
        const ext = type === 'audio/mp4' ? 'm4a' : type.split('/')[1]
        const data = new DataTransfer()
        data.items.add(new File(chunks, ['recording.' + ext], { type }))
        file.files = data.files
        file.onchange()
        status.textContent = 'Listen back before saving.'
      }
      recorder.start()
      button.textContent = 'Stop recording'
      file.disabled = form.elements.kind.disabled = form.querySelector('[type=submit]').disabled = true
      status.textContent = 'Recording · 0s'
      let seconds = 0
      timer = setInterval(() => {
        status.textContent = 'Recording · ' + ++seconds + 's'
        if (seconds >= 180 && recorder.state === 'recording') recorder.stop()
      }, 1000)
    } catch {
      finish()
      status.textContent = ''
      report('Microphone unavailable. Allow microphone access or choose an audio file.')
    } finally {
      button.disabled = false
    }
  }
  return () => {
    disposed = true
    if (recorder?.state === 'recording') recorder.stop()
    stopStream()
    clearInterval(timer)
    reset()
  }
}
