import { request, session } from './api.js'
import { sampleAudio } from './sound.js'
import { drawSpace } from './sky.js'
import { memoryForm, shareForm, universeForm } from './forms.js'
import {
  $,
  html,
  icon,
  when,
  showModal,
  closeModal,
  error,
  notify,
  shell,
  setTheme,
  themePicker,
  bindPicker,
  world,
  occasions,
  countDown,
} from './ui.js'

const demo = [
  {
    title: 'First light',
    story:
      'We woke up at five to watch the sun come up over the lake. You brought two cups and forgot the coffee.',
    kind: 'photo',
    created_at: '2026-06-10',
    author_name: 'Nia',
  },
  {
    title: 'Our song',
    story:
      'Eight notes from the music box you found at the market. I still know exactly when the last one lands.',
    kind: 'audio',
    created_at: '2026-03-14',
    author_name: 'Leo',
  },
  {
    title: 'A sealed letter',
    kind: 'note',
    locked: true,
    unlock_at: new Date(Date.now() + 864003500).toISOString(),
    created_at: '2026-02-18',
    author_name: 'Nia',
  },
  {
    title: 'The long way home',
    kind: 'note',
    story:
      'We missed our turn outside Naivasha. You pulled over, spread the blanket on the bonnet and pointed out Orion. I stopped looking at the map.',
    created_at: '2026-01-28',
    author_name: 'Leo',
  },
  {
    title: 'Midnight pancakes',
    kind: 'note',
    story:
      'The first one stuck to the pan. The second landed on the floor. We ate the third standing by the window, sharing one fork.',
    created_at: '2025-12-20',
    author_name: 'Nia',
  },
].map((m, i) => ({ ...m, id: String(i), approved: true, sample: true }))
const types = { note: 'Letter', audio: 'Voice note', photo: 'Photo' }
const glyph = (m) => (m.locked ? 'lock' : m.kind)
const stamp = (m) =>
  m.locked
    ? `<div class="timer">${icon('lock', 15)}<span data-unlock="${m.unlock_at}"></span></div>`
    : ''
const heading = (m) =>
  m.locked ? 'Time capsule' : m.sample && m.kind === 'audio' ? 'Music box' : types[m.kind]
const demoDetails = {
  title: 'Under the same stars',
  description: 'A little collection of our favourite firsts.',
  occasion: 'anniversary',
}

export function openSample(i) {
  readMemory(demo, i)
}

function readMemory(items, index, options = {}) {
  const { detail, invite, refresh } = options
  const m = items[index],
    owner = detail?.is_owner
  const controls = owner
    ? `<div class="actions owner-buttons">
    ${!m.approved ? '<button class="btn" data-action="approve">Approve</button><button class="plain danger" data-action="reject">Reject</button>' : ''}
    <button class="plain" data-action="edit">Edit</button>
    ${m.approved ? '<button class="plain danger" data-action="delete">Delete</button>' : ''}
    </div><div id="confirm-remove" hidden><p>This removes the memory and its attachment permanently.</p><button class="btn glass danger">Confirm removal</button></div>`
    : ''
  const showMedia = m.media_url || (m.sample && m.kind !== 'note')
  const local = new AbortController()
  let url, interval
  showModal(
    `<article class="reader">
    <div class="overline">${icon(glyph(m))} ${heading(m)}${m.approved ? '' : ' · Pending review'}</div>
    <h2 id="dialog-title">${html(m.title)}</h2>
    <div class="byline">${html(m.author_name)} · ${when(m.created_at)}</div>
    ${m.locked ? `${stamp(m)}<p>Opens ${when(m.unlock_at, true)}${owner ? ' · Only you can preview this memory.' : ''}</p>` : ''}
    ${showMedia ? '<div class="media">Loading…</div>' : ''}
    <p class="story">${html(m.story)}</p>
    ${controls}
    ${items.length > 1 ? `<div class="pager"><button class="round prev" aria-label="Previous memory">${icon('back')}</button><span>${index + 1} / ${items.length}</span><button class="round next" aria-label="Next memory">${icon('next')}</button></div>` : ''}
    </article>`,
    () => {
      local.abort()
      clearInterval(interval)
      if (url) URL.revokeObjectURL(url)
    },
  )
  const reader = $('.reader')
  reader.dataset.id = m.id
  if (m.locked) {
    countDown(reader)
    if (m.sample) interval = setInterval(() => countDown(reader), 1000)
  }
  if (items.length > 1) {
    const go = (offset) => readMemory(items, (index + offset + items.length) % items.length, options)
    $('.prev').onclick = () => go(-1)
    $('.next').onclick = () => go(1)
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.target.tagName === 'AUDIO') return
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      },
      { signal: local.signal },
    )
  }
  if (showMedia) {
    const area = $('.media')
    async function load() {
      const tag = document.createElement(m.kind === 'photo' ? 'img' : 'audio')
      if (m.kind === 'photo') tag.alt = m.title
      else tag.controls = true
      if (m.sample && m.kind === 'photo') tag.src = './dawn.svg'
      else {
        const file = m.sample
          ? sampleAudio()
          : await request(m.media_url, { blob: true, invite, signal: local.signal })
        if (local.signal.aborted) return
        tag.src = url = URL.createObjectURL(file)
      }
      tag.onerror = () => (area.textContent = 'This browser cannot open the attachment.')
      area.replaceChildren(tag)
    }
    load().catch(
      () => (area.textContent = 'Could not load this attachment. Try opening the memory again.'),
    )
  }
  if (owner) {
    async function apply(action) {
      const path = '/memories/' + m.id + '/'
      reader.querySelectorAll('button').forEach((b) => (b.disabled = true))
      try {
        if (action === 'delete') await request(path, { method: 'DELETE' })
        else await request(path + 'moderate/', { data: { action } })
        if (reader.isConnected) closeModal()
        await refresh()
        notify(action === 'approve' ? 'Memory approved.' : 'Memory removed.')
      } catch (e) {
        if (reader.isConnected) {
          reader.querySelectorAll('button').forEach((b) => (b.disabled = false))
          error(e.message)
        }
      }
    }
    reader.querySelectorAll('[data-action]').forEach(
      (b) =>
        (b.onclick = () => {
          const action = b.dataset.action
          if (action === 'edit') return memoryForm(detail, invite, refresh, m)
          if (action === 'approve') return apply(action)
          $('#confirm-remove').hidden = false
          $('#confirm-remove button').onclick = () => apply(action)
        }),
    )
  }
}

// Eight large targets per sky keep touch areas separate. The timeline always shows all.
const points = [
  [21, 22],
  [79, 68],
  [44, 84],
  [69, 15],
  [14, 60],
  [88, 35],
  [39, 38],
  [58, 57],
]
export async function openUniverse(id, invite, signal) {
  const sample = !id
  const path = '/universes/' + id + '/'
  const api = (suffix = '') => request(path + suffix, { invite, signal })
  shell('<div class="empty" role="status">Finding your stars…</div>')
  const detail = sample ? { ...demoDetails, theme: document.body.dataset.theme } : await api()
  if (signal.aborted) return
  let items = sample ? demo : await api('memories/')
  if (signal.aborted) return
  let page = 0,
    order = 'newest',
    filter = 'all',
    refreshing = false
  const side = detail.is_owner ? 'My universes' : 'Home'
  function frame() {
    setTheme(detail.theme)
    shell(`<section class="space">
      <div class="actions spread">
        <a class="plain" href="${detail.is_owner ? '#/dashboard' : '#/'}">${icon('back')} ${side}</a>
        ${sample ? themePicker() : `<span class="byline">${icon('lock', 14)} ${detail.is_owner ? 'Private' : detail.can_contribute ? 'Contributor' : 'View only'}</span>`}
      </div>
      <div class="sky-layout">
        <div class="intro">
          <div class="overline"><i></i> ${sample ? 'Interactive demo' : occasions[detail.occasion]}${detail.event_date ? ' · ' + when(detail.event_date + 'T12:00:00') : ''}</div>
          <h2 id="universe-title">${html(detail.title)}</h2>
          <p>${html(detail.description)}</p>
          <p class="hint"></p>
          <div class="actions">
            ${sample ? `<a class="btn" href="${session.user ? '#/dashboard?new=1' : '#/register'}">Create your own ${icon('up')}</a>` : ''}
            ${detail.can_contribute ? `<button id="add" class="btn">${icon('plus')} Add memory</button>` : ''}
            ${detail.is_owner ? `<button id="share" class="btn glass">${icon('share')} Share</button>` : ''}
            <button class="plain jump">${icon('chart')} Timeline</button>
          </div>
          ${
            detail.is_owner
              ? `<div class="actions tools">
            <button class="plain" id="settings">${icon('sliders', 16)} Settings</button>
            <button class="plain" id="export">${icon('download', 16)} Export ZIP</button>
            <button class="plain" id="reload">Refresh</button></div>`
              : ''
          }
        </div>
        <div class="art sky-art">${world()}<div id="stars"></div></div>
      </div>
      <div id="sky-pages"></div>
      <section id="timeline">
        <div class="heading"><h2>Memory <em>timeline</em></h2><div class="actions">
        ${detail.is_owner ? '<select aria-label="Show memories" id="filter"><option value="all">All memories</option><option value="pending">Pending review</option><option value="locked">Time capsules</option></select>' : ''}
        <select aria-label="Timeline order" id="order"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        </div></div>
        <div id="memories"></div>
      </section>
    </section>`)
    drawSpace()
    if (sample) bindPicker()
    $('.jump').onclick = () => $('#timeline').scrollIntoView()
    if (detail.can_contribute) $('#add').onclick = () => memoryForm(detail, invite, refresh)
    if (detail.is_owner) {
      $('#settings').onclick = () =>
        universeForm(detail, (updated) => {
          Object.assign(detail, updated)
          frame()
        })
      $('#share').onclick = () => shareForm(detail)
      $('#reload').onclick = refresh
      $('#export').onclick = async (e) => {
        const button = e.currentTarget
        button.disabled = true
        try {
          const file = await request(path + 'export/', { blob: true, signal })
          if (signal.aborted) return
          const a = document.createElement('a')
          a.href = URL.createObjectURL(file)
          a.download = 'afterglow-memories.zip'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 10000)
        } catch (e) {
          if (!signal.aborted) notify(e.message)
        } finally {
          button.disabled = false
        }
      }
      $('#filter').value = filter
      $('#filter').onchange = (e) => {
        filter = e.target.value
        timeline()
      }
    }
    $('#order').value = order
    $('#order').onchange = (e) => {
      order = e.target.value
      timeline()
    }
    render()
  }
  function connect(root, list) {
    root.querySelectorAll('[data-memory]').forEach((b) => {
      b.onclick = () => readMemory(list, Number(b.dataset.memory), { detail, invite, refresh })
    })
  }
  function timeline() {
    const list = items.filter((m) => filter === 'all' || (filter === 'pending' ? !m.approved : m.locked))
    if (order === 'oldest') list.reverse()
    const target = $('#memories')
    target.innerHTML = list.length
      ? list
          .map(
            (m, i) => `<button class="entry" data-memory="${i}">
      <span class="type">${icon(glyph(m), 21)}</span>
      <span class="entry-text"><small>${when(m.created_at)} · ${heading(m)} ${!m.approved ? '· Pending review' : ''}</small>
      <strong>${html(m.title)}</strong><small>${html(m.author_name)}</small></span>${stamp(m)}
      ${icon('up', 18)}</button>`,
          )
          .join('')
      : '<p class="empty">No memories here yet.</p>'
    connect(target, list)
    countDown(target)
  }
  function render() {
    const n = items.length,
      pending = items.filter((m) => !m.approved).length
    $('.hint').textContent =
      (sample ? 'Fictional memories. ' : '') +
      (n
        ? 'Select a star to open a memory.'
        : detail.can_contribute
          ? 'Add your first memory to light up the sky.'
          : 'No shared memories yet.') +
      (pending ? ' ' + pending + ' awaiting review.' : '')
    const pages = Math.ceil(n / points.length)
    page = Math.max(0, Math.min(page, pages - 1))
    const start = page * points.length
    const visible = items.slice(start, start + points.length)
    const stars = $('#stars')
    const lines = points
      .slice(0, visible.length)
      .map((p) => p.join(','))
      .join(' ')
    stars.innerHTML =
      `<svg aria-hidden="true" class="constellation" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${lines}"/></svg>` +
      visible
        .map(
          (
            m,
            i,
          ) => `<button class="memory-star" style="left:${points[i][0]}%;top:${points[i][1]}%;animation-delay:${i * 45}ms" data-memory="${start + i}" aria-label="${html(m.title)}">
      <i>${icon(glyph(m), 17)}</i><span>${html(m.title)}</span></button>`,
        )
        .join('')
    connect(stars, items)
    const pager = $('#sky-pages')
    pager.innerHTML =
      pages > 1
        ? `<div class="pager"><button class="round" id="earlier" aria-label="Previous stars">${icon('back')}</button>Sky ${page + 1} / ${pages}<button class="round" id="later" aria-label="More stars">${icon('next')}</button></div>`
        : ''
    if (pages > 1) {
      $('#earlier').onclick = () => {
        page = (page + pages - 1) % pages
        render()
      }
      $('#later').onclick = () => {
        page = (page + 1) % pages
        render()
      }
    }
    timeline()
  }
  async function refresh() {
    if (signal.aborted || refreshing || sample) return
    refreshing = true
    try {
      const list = await api('memories/')
      if (signal.aborted) return
      const open = $('.reader')?.dataset.id
      items = list
      render()
      if (open) {
        const index = items.findIndex((m) => m.id === open)
        if (index < 0) closeModal()
        else readMemory(items, index, { detail, invite, refresh })
      }
    } catch (e) {
      if (!signal.aborted) {
        if (!detail.is_owner) {
          closeModal()
          items = []
          render()
        }
        notify(e.message)
      }
    } finally {
      refreshing = false
    }
  }
  frame()
  let nextCheck = 0
  const timer = setInterval(() => {
    const due = countDown()
    if (due && !sample && Date.now() > nextCheck) {
      nextCheck = Date.now() + 15000
      refresh()
    }
  }, 1000)
  signal.addEventListener('abort', () => clearInterval(timer), { once: true })
}
