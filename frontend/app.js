import { session, request } from './api.js'
import { drawSpace } from './sky.js'
import { universeForm } from './forms.js'
import { openUniverse, openSample } from './universe.js'
import {
  $,
  html,
  icon,
  closeModal,
  notify,
  bindSubmit,
  shell,
  world,
  setTheme,
  themePicker,
  bindPicker,
  occasions,
} from './ui.js'

const startupTheme = () => sessionStorage.getItem('afterglow_theme') || 'midnight'

function landing(how) {
  const destination = session.user ? '#/dashboard?new=1' : '#/register'
  shell(`<section class="hero">
    <div class="copy">
      <div class="overline"><i></i> A private memory space</div>
      <h1>Some moments<br>deserve their<br>own <em>universe.</em></h1>
      <p>Turn photos, voice notes and letters into a constellation of memories, shared with the people you choose.</p>
      <div class="actions">
        <a href="${destination}" class="btn">Create a universe ${icon('up')}</a>
        <a href="#/demo" class="btn glass">${icon('play', 16)} Explore demo</a>
      </div>
    </div>
    <div class="art">
      ${world()}
      <div class="orbit-lines" aria-hidden="true"></div>
      ${[
        ['photo', 'First light'],
        ['audio', 'Our song'],
        ['lock', 'A sealed letter'],
      ]
        .map(
          ([glyph, title], index) =>
            `<button class="sample sample-${index}" data-sample="${index}" aria-label="Open example memory, ${title}"><i>${icon(glyph, 17)}</i><span>${title}</span></button>`,
        )
        .join('')}
    </div>
    <div class="hero-tools"><a href="#/how" class="scroll-link">${icon('down', 17)} Scroll to discover</a>${themePicker()}</div>
  </section>
  <section class="how" id="how">
    <div class="overline"><i></i> How it works</div>
    <h2>Build a sky <em>together.</em></h2>
    <div class="steps">
    <article>${icon('orbit', 34)}<h3>Choose your world</h3><p>Give your universe a name and a colour. Start with a graduation, a birthday or an ordinary Tuesday worth keeping.</p></article>
    <article>${icon('sparkle', 34)}<h3>Light up a star</h3><p>Write a letter, add a photo or record a voice. Choose a future date to keep a surprise sealed for guests.</p></article>
    <article>${icon('share', 34)}<h3>Invite your people</h3><p>Share a link or QR code. Let guests look around or invite them to add memories for you to approve.</p></article>
    </div><a href="${destination}" class="btn">Create a universe ${icon('up')}</a>
  </section>`)
  drawSpace()
  bindPicker()
  $('.palette').addEventListener('click', () =>
    sessionStorage.setItem('afterglow_theme', document.body.dataset.theme),
  )
  document
    .querySelectorAll('[data-sample]')
    .forEach((b) => (b.onclick = () => openSample(Number(b.dataset.sample))))
  if (how) {
    $('#how').scrollIntoView()
    history.replaceState(null, '', '#/')
  }
}
function account(register) {
  shell(`<section class="account">
    <div class="art">${world()}</div>
    <div class="panel">
    <div class="overline">${icon('sparkle')} Afterglow</div>
    <h2>${register ? 'Start your <em>sky.</em>' : 'Welcome <em>back.</em>'}</h2>
    <form id="auth-form">
      ${register ? '<label>Your name<input required minlength="2" maxlength="80" name="name" autocomplete="name"></label>' : ''}
      <label>Email address<input name="email" autocomplete="email" type="email" required maxlength="150"></label>
      <label>Password<input name="password" autocomplete="${register ? 'new-password' : 'current-password'}" type="password" required minlength="8" placeholder="At least 8 characters"></label>
      <button class="btn" type="submit">${register ? 'Create account' : 'Sign in'} ${icon('next')}</button>
    </form>
    <p role="alert" class="error"></p>
    <p>${register ? 'Have an account? <a href="#/account">Sign in</a>' : 'New to Afterglow? <a href="#/register">Create account</a>'}</p>
    </div></section>`)
  drawSpace()
  const signalForForm = controller.signal
  bindSubmit($('#auth-form'), async (data) => {
    const res = await request('/auth/' + (register ? 'register' : 'login') + '/', {
      data: Object.fromEntries(data),
    })
    if (signalForForm.aborted) return
    const theme = startupTheme()
    session.login(res)
    sessionStorage.setItem('afterglow_theme', theme)
    location.hash = register ? '/dashboard?new=1' : '/dashboard'
  })
}
async function dashboard(create, signal) {
  if (!session.user) {
    location.hash = '/account'
    return
  }
  shell(`<section class="workspace">
    <div class="actions spread">
      <div class="overline">${icon('lock', 15)} Your private space</div>
      <button class="plain" id="logout">${icon('logout')} Sign out</button>
    </div>
    <div class="heading"><h2>Welcome, <em>${html(session.user.name)}.</em></h2>
      <button id="new" class="btn">${icon('plus')} New universe</button>
    </div><p class="error" role="alert"></p>
    <div class="cards" id="list">Finding your universes…</div>
  </section>`)
  $('#logout').onclick = async (e) => {
    e.target.disabled = true
    try {
      await request('/auth/logout/', { method: 'POST' })
    } catch {
      notify('Signed out on this device. The server could not confirm sign out.')
    }
    session.clear()
    location.hash = '/'
  }
  $('#new').onclick = () => universeForm()
  if (create) {
    history.replaceState(null, '', '#/dashboard')
    universeForm()
  }
  const list = await request('/universes/', { signal })
  if (signal.aborted) return
  $('#list').innerHTML = list.length
    ? list
        .map(
          (u) => `<a class="universe-card ${u.theme}" href="#/universe/${u.id}">
    <div class="mini-world"></div>
    <div class="overline">${occasions[u.occasion]}</div><h3>${html(u.title)}</h3>
    <span>${u.memory_count} ${u.memory_count === 1 ? 'memory' : 'memories'} ${icon('up', 16)}</span></a>`,
        )
        .join('')
    : `<div class="empty">${icon('orbit', 38)}<h3>Your sky is waiting.</h3><p>Create your first universe to start saving memories.</p></div>`
}
let controller
async function route() {
  controller?.abort()
  closeModal()
  controller = new AbortController()
  const { signal } = controller
  const [path, query] = location.hash.slice(1).split('?')
  const params = new URLSearchParams(query)
  const legacy = new URLSearchParams(location.search).get('invite')
  setTheme(startupTheme())
  window.scrollTo(0, 0)
  drawSpace()
  try {
    if (path === '/demo') await openUniverse(null, '', signal)
    else if (path?.startsWith('/universe/')) {
      const id = path.slice(10)
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw Error('This invitation is incomplete.')
      const invite = params.get('invite') || legacy || ''
      if (legacy)
        history.replaceState(
          null,
          '',
          location.pathname + '#' + path + '?invite=' + encodeURIComponent(invite),
        )
      await openUniverse(id, invite, signal)
    } else if (path === '/dashboard' || path === '/create')
      await dashboard(params.has('new') || path === '/create', signal)
    else if (path === '/account' || path === '/register') account(path === '/register')
    else landing(path === '/how')
  } catch (e) {
    if (signal.aborted) return
    closeModal()
    shell(`<div class="empty"><h2>We couldn't open this page.</h2><p>${html(e.message)}</p>
      <a class="btn glass" href="#/">Go home</a></div>`)
  }
}
window.addEventListener('hashchange', route)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) route()
})
route()
