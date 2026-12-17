// These examples only appear in the public demo. They never enter a user's universe.
export const examples = [
  {
    title: 'One more take',
    place: 'Limuru',
    story:
      'We balanced my phone on the bonnet for a serious anniversary photo. Then you sneezed. This is the one I printed.',
    kind: 'photo',
    photo: './photos/road.webp',
    alt: 'Nia and Leo laughing beside their car in the evening sun',
    created_at: '2026-12-06T17:42:00+03:00',
    author_name: 'Nia',
  },
  {
    title: 'Our song',
    place: 'Nairobi',
    story:
      'Eight notes from the music box you found at the market. I still know exactly when the last one lands.',
    kind: 'audio',
    created_at: '2026-11-08T14:35:00+03:00',
    author_name: 'Leo',
  },
  {
    title: 'A sealed letter',
    kind: 'note',
    locked: true,
    unlock_at: new Date(Date.now() + 864003500).toISOString(),
    created_at: '2026-10-22T10:00:00+03:00',
    author_name: 'Nia',
  },
  {
    title: 'City lights',
    place: 'Nairobi',
    story:
      'The restaurant had lost our reservation. We took two samosas up to the roof and watched the office lights go out, one floor at a time.',
    kind: 'photo',
    photo: './photos/rooftop.webp',
    alt: 'The two of us sitting under string lights overlooking Nairobi at dusk',
    created_at: '2026-09-12T18:50:00+03:00',
    author_name: 'Leo',
  },
  {
    title: 'First light',
    place: 'Lake Naivasha',
    story:
      'We woke up at five to watch the sun come up over the lake. You brought two cups and forgot the coffee.',
    kind: 'photo',
    photo: './photos/sunrise.webp',
    alt: 'A wooden fishing boat on Lake Naivasha in the orange morning mist',
    created_at: '2026-06-10T06:33:00+03:00',
    author_name: 'Nia',
  },
  {
    title: 'The long way home',
    place: 'Naivasha',
    kind: 'note',
    story:
      'We missed our turn outside Naivasha. You pulled over, spread the blanket on the bonnet and pointed out Orion. I stopped looking at the map.',
    created_at: '2026-06-09T19:50:00+03:00',
    author_name: 'Leo',
  },
  {
    title: 'Midnight pancakes',
    place: 'Kilimani',
    kind: 'photo',
    photo: './photos/pancakes.webp',
    alt: 'Pancakes with strawberries and two mismatched cups of tea by lamplight',
    story:
      'The first one stuck to the pan. The second landed on the floor. By the time we had a whole stack it was past midnight. We ate them standing by the window, sharing one fork.',
    created_at: '2026-02-15T00:14:00+03:00',
    author_name: 'Nia',
  },
  {
    title: 'Two stops early',
    place: 'Westlands',
    kind: 'note',
    story:
      'I got off the matatu two stops early so I could walk you home. You told me last week you knew the whole time.',
    created_at: '2025-12-06T16:00:00+03:00',
    author_name: 'Leo',
  },
].map((m, i) => ({ ...m, id: String(i), approved: true, sample: true }))

export function previewPrints() {
  return [0, 3, 4]
    .map((index, position) => {
      const m = examples[index]
      return `<button class="snapshot print-${position}" data-sample="${index}" aria-label="Open photo, ${m.title}">
      <img src="${m.photo}" alt="" width="762" height="506"><span>${m.title}</span>
    </button>`
    })
    .join('')
}
