import { soundOn, toggleSound } from './sound.js'
import { session } from './api.js'
export const $ = (selector, root = document) => root.querySelector(selector)
export const html = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const paths = {
  next: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6 6-6-6 6-6',
  up: 'M5 19 19 5M6 5h13v13',
  down: 'M12 4v16m-6-6 6 6 6-6',
  star: 'M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z',
  sparkle:
    'M9 4Q10 13 17 14Q10 15 9 23Q8 15 1 14Q8 13 9 4ZM18 1Q19 6 23 6Q19 7 18 11Q17 7 13 6Q17 6 18 1Z',
  note: 'M3 5h18v14H3zM3 6l9 7 9-7',
  photo: 'M3 3h18v18H3zM3 17l5-5 4 4 4-6 5 6M10 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  audio: 'M3 10v4M7.5 6v12M12 2v20M16.5 8v8M21 5v14',
  mic: 'M9 5a3 3 0 1 1 6 0v7a3 3 0 1 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  share:
    'M19 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M19 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 11l5-4M8 13l5 4',
  play: 'M8 5l11 7-11 7z',
  plus: 'M12 3v18M3 12h18',
  close: 'M5 5l14 14M5 19 19 5',
  sliders:
    'M4 7h4m4 0h8M4 17h8m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  chart: 'M4 5h2v2H4zM4 11h2v2H4zM4 17h2v2H4zM10 6h10M10 12h10M10 18h10',
  orbit: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M5 10C-7 19 6 20 16 14S24 3 17 6',
  logout: 'M9 3H3v18h6M9 12h12m-5-5 5 5-5 5',
}
export const icon = (name, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="${['play', 'star'].includes(name) ? 'currentColor' : 'none'}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
export const themes = { midnight: 'Midnight', rose: 'Dusty rose', aurora: 'Aurora' }
export const occasions = {
  other: 'Something special',
  wedding: 'Wedding',
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  graduation: 'Graduation',
  family: 'Family',
  tribute: 'Tribute',
}
export const when = (date, time = false) =>
  new Date(date).toLocaleString('en-GB', {
    dateStyle: 'medium',
    ...(time ? { timeStyle: 'short' } : {}),
  })
export function setTheme(theme) {
  document.body.dataset.theme = Object.hasOwn(themes, theme) ? theme : 'midnight'
}
export function themePicker() {
  return `<div class="palette" role="group" aria-label="Preview themes">${Object.entries(themes)
    .map(
      ([key, name]) =>
        `<button class="swatch ${key}" title="${name}" aria-label="${name}" data-color="${key}"></button>`,
    )
    .join('')}<span></span></div>`
}
export function bindPicker() {
  const change = (key) => {
    setTheme(key)
    $('.palette span').textContent = themes[key]
    document
      .querySelectorAll('[data-color]')
      .forEach((b) => b.setAttribute('aria-pressed', String(key === b.dataset.color)))
  }
  change(document.body.dataset.theme)
  document.querySelectorAll('[data-color]').forEach((b) => (b.onclick = () => change(b.dataset.color)))
}
let resetNotice
export function notify(message) {
  clearTimeout(resetNotice)
  $('#notice').textContent = message
  resetNotice = setTimeout(() => ($('#notice').textContent = ''), 4500)
}
const dialog = $('#modal')
let dispose
export function closeModal() {
  dispose?.()
  dispose = null
  if (dialog.open) dialog.close()
  dialog.replaceChildren()
}
dialog.oncancel = (e) => {
  e.preventDefault()
  closeModal()
}
dialog.onclick = (e) => {
  if (e.target === dialog) closeModal()
}
export function showModal(contents, cleanup) {
  closeModal()
  dispose = cleanup
  dialog.innerHTML = `<div class="inside"><button class="round dismiss" aria-label="Close">${icon('close')}</button>${contents}<p role="alert" class="error"></p></div>`
  $('.dismiss', dialog).onclick = closeModal
  dialog.showModal()
  dialog.scrollTop = 0
}
export function error(message) {
  const out = dialog.open ? $('.error', dialog) : $('#app .error')
  if (!out) return notify(message)
  out.textContent = message
  out.scrollIntoView({ block: 'nearest' })
}
export function bindSubmit(form, callback) {
  form.onsubmit = async (e) => {
    e.preventDefault()
    const button = $('[type=submit]', form)
    if (button.disabled) return
    const data = new FormData(form)
    button.disabled = true
    try {
      await callback(data)
    } catch (e) {
      if (form.isConnected) error(e.message)
    } finally {
      button.disabled = false
    }
  }
}
export function shell(contents) {
  $('#app').innerHTML = `<div class="wrap">
  <header>
    <a href="#/" class="logo"><img src="./mark.svg" width="42" height="42" alt="">afterglow</a>
    <nav>
      <a class="nav-text" href="${location.hash === '#/' || location.hash === '#/demo' || !location.hash ? '#/how' : '#/demo'}">${location.hash === '#/' || location.hash === '#/demo' || !location.hash ? 'How it works' : 'Explore demo'}</a>
      <button id="sound" class="plain" aria-label="Ambient sound">${icon('audio')}<span></span></button>
      <a class="btn glass nav-btn" href="${session.user ? '#/dashboard' : '#/account'}">${session.user ? 'My universes' : 'Sign in'} ${icon('up', 15)}</a>
    </nav>
  </header><main>${contents}</main>
  <footer><span>${icon('lock', 14)} Private by invitation</span><a href="#/how">How it works</a></footer></div>`
  function update() {
    $('#sound span').textContent = soundOn() ? 'Sound on' : 'Sound off'
    $('#sound').setAttribute('aria-pressed', String(soundOn()))
  }
  update()
  $('#sound').onclick = async () => {
    $('#sound').disabled = true
    try {
      await toggleSound()
    } catch {
      notify('Sound is unavailable in this browser.')
    } finally {
      update()
      $('#sound').disabled = false
    }
  }
}
export function world() {
  return `<div class="world" aria-hidden="true"><canvas width="1800" height="1200" class="planet"></canvas>
    <div class="moon"></div><div class="moon tiny"></div></div>`
}
export function countDown(root = document) {
  let due = false
  root.querySelectorAll('[data-unlock]').forEach((node) => {
    const seconds = Math.ceil((Date.parse(node.dataset.unlock) - Date.now()) / 1000)
    if (seconds <= 0) {
      node.textContent = 'Checking unlock…'
      due = true
      return
    }
    const two = (n) => String(Math.floor(n)).padStart(2, '0')
    node.textContent =
      (seconds >= 86400 ? Math.floor(seconds / 86400) + 'd ' : '') +
      [two((seconds / 3600) % 24), two((seconds / 60) % 60), two(seconds % 60)].join(':')
  })
  return due
}
