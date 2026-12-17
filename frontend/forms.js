import { session, request } from './api.js'
import { voiceRecorder } from './sound.js'
import {
  $,
  html,
  icon,
  showModal,
  closeModal,
  bindSubmit,
  error,
  notify,
  themes,
  occasions,
  setTheme,
} from './ui.js'

const options = (values, selected) =>
  Object.entries(values)
    .map(
      ([key, name]) => `<option value="${key}" ${key === selected ? 'selected' : ''}>${name}</option>`,
    )
    .join('')
export function universeForm(detail, refresh) {
  const oldTheme = document.body.dataset.theme
  showModal(
    `<div class="overline">${detail ? 'Universe settings' : 'A new beginning'}</div>
    <h2 id="dialog-title">${detail ? 'Edit your' : 'Create a'} <em>universe</em></h2>
    <form id="universe-form">
      <label>Name your universe<input name="title" maxlength="100" required placeholder="The summer we met" value="${html(detail?.title)}"></label>
      <label>Description <small>Optional</small><textarea name="description" maxlength="600" placeholder="What would you like to remember?">${html(detail?.description)}</textarea></label>
      <div class="pair">
        <label>Occasion<select name="occasion">${options(occasions, detail?.occasion)}</select></label>
        <label>Atmosphere<select name="theme">${options(themes, detail?.theme || oldTheme)}</select></label>
      </div>
      <label>Event date <small>Optional</small><input type="date" name="event_date" value="${html(detail?.event_date)}"></label>
      <label class="check"><input type="checkbox" name="allow_guest_posts" ${detail?.allow_guest_posts === false ? '' : 'checked'}>Accept memories from contributors</label>
      <button class="btn" type="submit">${detail ? 'Save changes' : 'Create universe'} ${icon('sparkle')}</button>
    </form>`,
    () => setTheme(oldTheme),
  )
  const form = $('#universe-form')
  form.elements.theme.onchange = (e) => setTheme(e.target.value)
  bindSubmit(form, async (fd) => {
    const data = Object.fromEntries(fd)
    data.allow_guest_posts = fd.has('allow_guest_posts')
    data.event_date ||= null
    if (detail) {
      const updated = await request('/universes/' + detail.id + '/', { method: 'PATCH', data })
      if (!form.isConnected) return
      closeModal()
      refresh(updated)
      notify('Universe updated.')
    } else {
      const r = await request('/universes/', { data })
      session.invite(r.universe.id, 'view', r.view_invite_token)
      session.invite(r.universe.id, 'contribute', r.contribute_invite_token)
      if (!form.isConnected) return
      closeModal()
      location.hash = '/universe/' + r.universe.id
    }
  })
}
function dateInput(date) {
  const d = new Date(date)
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function memoryForm(detail, invite, refresh, m) {
  let cleanup
  const editing = Boolean(m),
    kind = m?.kind || 'note'
  const locked = m?.locked && m.unlock_at
  showModal(
    `<div class="overline">${html(detail.title)}</div>
    <h2 id="dialog-title">${editing ? 'Edit' : 'Add'} a <em>memory</em></h2>
    <form id="memory-form">
      ${editing ? '' : `<label>Memory type<select id="kind" name="kind">${options({ note: 'Written story', photo: 'Photograph', audio: 'Voice message' }, kind)}</select></label>`}
      <label>Title<input name="title" required maxlength="100" placeholder="The night we got lost" value="${html(m?.title)}"></label>
      <label>Your name<input name="author_name" required maxlength="80" autocomplete="name" value="${html(m?.author_name ?? session.user?.name)}"></label>
      <label>Your story<textarea name="story" maxlength="2000" placeholder="What do you remember most?">${html(m?.story)}</textarea></label>
      ${
        editing
          ? ''
          : `<section id="attachment" hidden>
        <label>Attach a file <small>Up to 8 MB</small><input type="file" name="attachment"></label>
        <div id="voice" hidden>
          <button id="record" class="btn glass" type="button">${icon('mic')} Record voice</button>
          <small id="record-status"></small>
          <audio controls hidden></audio>
        </div>
      </section>`
      }
      <label class="check"><input type="checkbox" name="capsule" ${locked ? 'checked' : ''}>Seal as a time capsule</label>
      <label id="time">Unlock in your local time<input name="unlock_at" type="datetime-local" value="${locked ? dateInput(locked) : ''}">
      <small>The owner can preview it. Guests wait until the date you choose.</small></label>
      ${detail.is_owner ? '' : '<small>The owner reviews your memory before other guests can see it.</small>'}
      <button class="btn" type="submit">${editing ? 'Save changes' : detail.is_owner ? 'Add memory' : 'Submit for review'} ${icon('sparkle')}</button>
    </form>`,
    () => cleanup?.(),
  )
  const form = $('#memory-form'),
    fields = form.elements
  if (!editing) {
    const update = () => {
      const k = fields.kind.value
      $('#attachment').hidden = k === 'note'
      $('#voice').hidden = k !== 'audio'
      fields.attachment.accept =
        k === 'photo'
          ? 'image/jpeg,image/png,image/webp'
          : 'audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg,.m4a'
      fields.attachment.value = ''
      fields.attachment.required = k !== 'note'
      fields.story.required = k === 'note'
      fields.attachment.onchange?.()
    }
    cleanup = voiceRecorder(form, error)
    fields.kind.onchange = update
    update()
  } else fields.story.required = kind === 'note'
  function seal() {
    $('#time').hidden = !fields.capsule.checked
    fields.unlock_at.required = fields.capsule.checked
    fields.unlock_at.min =
      locked && Date.parse(locked) < Date.now() + 60000
        ? dateInput(locked)
        : dateInput(Date.now() + 60000)
  }
  fields.capsule.onchange = seal
  seal()
  bindSubmit(form, async (data) => {
    const unlock = data.has('capsule') ? new Date(data.get('unlock_at')).toISOString() : null
    data.delete('capsule')
    data.delete('unlock_at')
    if (editing) {
      const body = Object.fromEntries(data)
      if ((unlock || locked) && !(unlock && locked && dateInput(locked) === dateInput(unlock)))
        body.unlock_at = unlock
      await request('/memories/' + m.id + '/', { method: 'PATCH', data: body })
    } else {
      if (unlock) data.set('unlock_at', unlock)
      if (data.get('kind') === 'note') data.delete('attachment')
      if (data.get('attachment')?.size > 8 * 1024 * 1024) throw Error('Choose a file under 8 MB.')
      await request('/universes/' + detail.id + '/memories/', { data, invite })
    }
    if (!form.isConnected) return
    closeModal()
    notify(
      editing
        ? 'Changes saved.'
        : detail.is_owner
          ? 'Your memory has joined the sky.'
          : 'Thank you! Your memory is awaiting approval.',
    )
    await refresh()
  })
}

export function shareForm(detail) {
  showModal(`<div class="overline">${icon('lock', 14)} By invitation</div><h2 id="dialog-title">Share your <em>sky</em></h2>
    <label>Link access<select id="mode"><option value="view">View only</option><option value="contribute">Contribute memories</option></select></label>
    <p id="permission"></p><div id="invite"></div>
    <button id="rotate" class="plain"></button>
    <div id="confirm-rotate" hidden><p>Everyone with the previous link of this type will lose access.</p>
    <button class="btn glass" id="confirm">Replace link</button></div>`)
  const mode = $('#mode'),
    area = $('#invite'),
    rotate = $('#rotate'),
    confirm = $('#confirm-rotate')
  async function render() {
    const key = session.invite(detail.id, mode.value)
    confirm.hidden = true
    rotate.textContent = key ? 'Replace this link' : 'Generate a new link'
    $('#permission').textContent =
      mode.value === 'view'
        ? 'Anyone with this link can view approved memories once unlocked.'
        : detail.allow_guest_posts
          ? 'Guests can view approved memories and submit their own for your review.'
          : 'Contributions are paused in Settings. These guests can still view approved memories.'
    area.replaceChildren()
    if (!key) {
      area.textContent =
        'No saved link in this tab. Generating one revokes the previous link of this type.'
      return
    }
    const link =
      location.origin +
      location.pathname +
      '#/universe/' +
      detail.id +
      '?invite=' +
      encodeURIComponent(key)
    area.innerHTML = `<div id="qr"></div><input aria-label="Invitation link" readonly value="${html(link)}"><button class="btn" id="copy">Copy link ${icon('share')}</button>`
    const qr = $('#qr'),
      copy = $('#copy'),
      input = $('input', area)
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link)
        copy.textContent = 'Copied!'
      } catch {
        input.select()
        copy.textContent = 'Select and copy the link above'
      }
    }
    try {
      const { qrcode } = await import('./vendor/qrcode.js')
      const code = qrcode(0, 'M')
      code.addData(link)
      code.make()
      qr.innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true })
    } catch {
      qr.textContent = 'QR unavailable. You can still copy the link.'
    }
  }
  mode.onchange = render
  rotate.onclick = () => (confirm.hidden = !confirm.hidden)
  $('#confirm').onclick = async (e) => {
    const type = mode.value
    e.target.disabled = mode.disabled = true
    try {
      const result = await request('/universes/' + detail.id + '/invite/', { data: { mode: type } })
      session.invite(detail.id, type, result.invite_token)
      if (area.isConnected) render()
    } catch (e) {
      error(e.message)
    } finally {
      e.target.disabled = mode.disabled = false
    }
  }
  render()
}
