/** The fifth example: solid blocks on a floor seen at an angle. A photo archive moves house, as a paper model on a cutting mat. All of it is invented. */
import { BLUE, GOLD, INK, RED, WHITE, WOOD, box, fold, front, at, photo, print, right, sheet, svg, tube } from '../art/paper.mjs'
export const id = 'example-paper'
export const order = 5
const MAT = '#2F6B57', LINE = '#4E8A74'

const drawers = (x, y, w, d, h, n, color) => box(x, y, 0, w, d, h, color) + Array.from({ length: n }, (_, i) => { const z = 4 + i * ((h - 5) / n), t = (h - 5) / n - 3; return front(y + d, x + 4, x + w - 4, z, z + t, WHITE, 1.2) + fold([[x + w / 2 - 5, y + d, z + t * 0.55], [x + w / 2 + 5, y + d, z + t * 0.55]], INK, 2.4) }).join('')
const shelf = (x, y, w, d, h) => box(x, y, 0, w, d, h, BLUE) + [0, 1, 2].map(i => { const z = 4 + i * ((h - 4) / 3), t = (h - 4) / 3 - 4; return front(y + d, x + 4, x + w - 4, z, z + t, INK, 1) + [0, 1, 2].map(k => (i === 2 && k > 0 ? '' : front(y + d, x + 6 + k * 9, x + 13 + k * 9, z, z + t - 4 - ((i + k) % 2) * 2, [WHITE, GOLD, RED][(i + k) % 3], 0.9))).join('') }).join('')
const art = {
  count: svg(drawers(-20, -16, 40, 30, 60, 3, WOOD) + print(-14, -12, 61, 20, 16) + sheet([[-16, 14, 24], [16, 14, 24], [16, 28, 24], [-16, 28, 24]], INK) + photo(-10, 20, 24, 18, 15) + front(28, -16, 16, 9, 24, WHITE) + right(16, 14, 28, 9, 24, '#D9D3C4') + fold([[-5, 28, 17], [5, 28, 17]], INK, 2.4)),
  shelves: svg(shelf(-19, -16, 38, 32, 66)),
  whole: svg(box(-25, 4, 0, 18, 18, 15, GOLD) + photo(-18, -8, 0, 40, 46, BLUE, '#3F8A6E') + tube(16, 14, 0, 8.5, 25, RED) + tube(16, 14, 25, 3.4, 5, INK)),
  twice: svg(box(-30, -15, 0, 26, 28, 9, BLUE) + print(-28, -13, 10, 22, 24) + box(4, -15, 0, 26, 28, 9, WOOD) + print(6, -13, 10, 22, 24) + photo(-12, -6, 34, 24, 22) + fold([[-6, -4, 30], [-15, -1, 19]], INK, 2.4) + fold([[8, -4, 30], [17, -1, 19]], INK, 2.4)),
  copy: svg([[-28, -9], [22, -9], [-28, 9], [22, 9]].map(([x, y]) => box(x, y, 0, 5, 4, 15, INK)).join('') + box(-34, -13, 15, 68, 28, 7, RED) + [0, 1, 2, 3, 4, 5].map(i => (([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="2.3" fill="${WHITE}"/>`)(at(-28 + i * 11.4, 15, 18.5))).join('') + print(-31, -9, 23, 18, 19) + print(-8, -9, 23, 18, 19, GOLD, '#3F8A6E') + print(15, -9, 23, 18, 19, BLUE, GOLD)),
  same: svg(photo(-14, -14, 0, 38, 44) + photo(-28, 14, 0, 38, 44)),
  compare: svg(box(-30, -4, 0, 24, 24, 13, BLUE) + print(-28, -2, 14, 20, 20) + box(6, -18, 0, 24, 24, 13, WOOD) + print(8, -16, 14, 20, 20) + (([x, y]) => `<path d="M${x + 15} ${y + 15}L${x + 30} ${y + 31}" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M${x + 17} ${y + 17}L${x + 30} ${y + 31}" stroke="${RED}" stroke-width="4.4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="20" fill="${WHITE}" fill-opacity=".78" stroke="${INK}" stroke-width="5"/><path d="M${x - 9} ${y - 5}h18M${x - 9} ${y + 5}h18" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`)([66, 32])),
  open: svg(box(-26, -18, 0, 52, 36, 13, WHITE) + sheet([[-16, -8, 13], [16, -8, 13], [16, 8, 13], [-16, 8, 13]], INK) + (([x, y], [u, v]) => `<path d="M${x} ${y}L${u} ${v}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${x} ${y}L${u} ${v}" stroke="${WHITE}" stroke-width="5.4" stroke-linecap="round"/><circle cx="${u}" cy="${v}" r="9" fill="${RED}" stroke="${INK}" stroke-width="1.8"/><circle cx="${u - 3}" cy="${v - 3}" r="2.4" fill="${WHITE}"/>`)(at(0, 0, 13), at(16, -6, 48)) + front(18, -20, -8, 4, 9, GOLD, 1) + front(18, 6, 20, 4, 9, WHITE, 1)),
  rest: svg(drawers(-20, -16, 40, 32, 52, 3, WOOD) + sheet([[-4, -16, 52.6], [4, -16, 52.6], [4, 16, 52.6], [-4, 16, 52.6]], RED, 1.2) + front(16.4, -4, 4, 0, 52, RED, 1.2) + (([x, y]) => `<path d="M${x} ${y}c-16-15-22 0 0 1c22-1 16-16 0-1z" fill="${RED}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`)(at(0, 0, 54))),
  clear: svg(sheet([[-22, -18, 30], [22, -18, 30], [22, 18, 30], [-22, 18, 30]], '#8B6240') + sheet([[-22, -18, 30], [22, -18, 30], [26, -34, 36], [-18, -34, 36]], WOOD) + sheet([[-22, 18, 30], [22, 18, 30], [22, 18, 0], [-22, 18, 0]], WOOD) + sheet([[22, 18, 30], [22, -18, 30], [22, -18, 0], [22, 18, 0]], '#AE8158') + sheet([[-22, 18, 30], [22, 18, 30], [18, 31, 21], [-26, 31, 21]], '#E8C49C') + sheet([[22, 18, 30], [22, -18, 30], [36, -20, 23], [36, 14, 23]], '#C6976A')),
}

/** Tools and scraps that lie on the mat where no step stands, drawn flat: the board tilts them. */
const loose = (() => {
  const w = 1683, h = 886
  const thin = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`
  /** A box not folded yet. */
  const net = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M7 7h60v-46h64v46h60v64h-60v46H67V71H7z" fill="${INK}" opacity=".18"/><path d="M0 0h60v-46h64V0h60v64h-60v46H60V64H0z" fill="${c}" ${thin}/><path d="M60 0h64v64H60z" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="7 6"/></g>`
  const ruler = `<g transform="translate(96 742)"><rect x="6" y="6" width="420" height="46" rx="4" fill="${INK}" opacity=".18"/><rect width="420" height="46" rx="4" fill="#D5DEE0" ${thin}/><path d="${Array.from({ length: 40 }, (_, i) => `M${12 + i * 10} 0v${i % 5 ? 9 : 17}`).join('')}" stroke="${INK}" stroke-width="1.6"/><circle cx="402" cy="29" r="7" fill="${MAT}" ${thin}/></g>`
  const pencil = `<g transform="translate(1392 96) rotate(24)"><path d="M6 7h178l26 11-26 11H6z" fill="${INK}" opacity=".18"/><rect width="172" height="22" fill="${GOLD}" ${thin}/><path d="M0 7.5H172M0 14.5H172" stroke="${INK}" stroke-width="1" opacity=".5"/><path d="M172 0l30 11-30 11z" fill="#F0D9B8" ${thin}/><path d="M192 7.4l10 3.6-10 3.6z" fill="${INK}"/><rect x="-20" width="20" height="22" rx="4" fill="${RED}" ${thin}/></g>`
  const scraps = [[850, 78, 12, '34 0 52 30 0 40', RED], [1270, 64, -20, '0 0 38 6 20 34', WHITE], [600, 786, 8, '0 0 46 0 60 26 14 32', WHITE], [684, 806, 30, '0 0 30 4 8 30', BLUE], [1500, 760, 16, '0 0 44 4 30 32 6 26', GOLD]].map(([x, y, r, p, c]) => `<polygon transform="translate(${x} ${y}) rotate(${r})" points="${p}" fill="${c}" ${thin}/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w + 12} ${h + 12}">${ruler}${net(1052, 118, WHITE)}${pencil}${scraps}</svg>`
})()

export const board = {
  title: 'The archive moves house',
  goal: 'Bring 412,000 photos to a new storage while people keep opening them.',
  look: {
    name: 'A paper model on a cutting mat',
    palette: { surface: WHITE, ink: INK, muted: '#56666B', onSky: '#FFFFFF', accent: '#C9402A', part: BLUE, states: { done: '#1E7A5A', working: '#2A6FB0', waiting: '#B35C00' } },
    type: { display: 'bricolage', body: 'hanken' }, node: 'block', edge: 'curve', traveller: 'dot', corner: 10,
    backdrop: [{ kind: 'sky', colors: ['#173B31', '#1C4438'], angle: 160 }],
    floor: { pattern: 'grid', color: MAT, line: LINE },
    ground: { svg: loose, fade: false, at: { col: -0.95, row: -0.95 }, size: { cols: 1695 / 244, rows: 898 / 216 } },
  },
  tracks: [{ id: 'new', title: 'The new storage', color: '#4FA3CF' }, { id: 'move', title: 'The move', color: RED }, { id: 'old', title: 'The old storage', color: '#EDA92F' }],
  nodes: [
    { id: 'count', title: 'Count the photos', track: 'old', state: 'done', picture: art.count, at: { col: 0, row: 1 }, by: 'Aya', text: 'The old storage said 398,000. There are 412,000: nobody had counted the ones from the first app.' },
    { id: 'shelves', title: 'Build the shelves', track: 'new', state: 'done', picture: art.shelves, at: { col: 1, row: 0 }, by: 'Leo', text: 'Room for twice as many, with one shelf for each year.' },
    { id: 'whole', title: 'Keep them whole', type: 'decision', track: 'old', state: 'done', picture: art.whole, at: { col: 1, row: 2 }, text: 'Every photo moves in full size. Smaller copies are made later, from the new storage.', rejected: [{ title: 'Shrink while moving', why: 'A mistake there could not be undone.' }, { title: 'Move only recent years', why: 'People open old photos more than we thought.' }] },
    { id: 'twice', title: 'Save to both', track: 'new', state: 'done', picture: art.twice, at: { col: 2, row: 0 }, by: 'Leo', text: 'A photo taken today goes to both places, so nothing is missing on the day of the switch.' },
    { id: 'copy', title: 'Copy, oldest first', track: 'move', state: 'working', progress: 0.62, by: 'Aya', now: '2016 is on its way', picture: art.copy, scene: 'years', at: { col: 2, row: 1 }, text: 'Year by year and mostly at night, so nobody waits longer for a picture.' },
    { id: 'same', title: 'Keep doubles?', type: 'question', track: 'old', state: 'waiting', picture: art.same, at: { col: 2, row: 2 }, text: 'About 9,000 photos were sent twice. Keeping both is safe; keeping one is tidier.' },
    { id: 'compare', title: 'Compare the two', track: 'move', state: 'planned', picture: art.compare, at: { col: 3, row: 1 }, text: 'Every photo, bit by bit. One that differs is copied again.' },
    { id: 'open', title: 'Open the new one', type: 'milestone', track: 'new', state: 'planned', picture: art.open, scene: 'visit', at: { col: 4, row: 1 }, text: 'From here on, photos come from the new storage. One lever, and it goes both ways.' },
    { id: 'rest', title: 'Leave the old be', track: 'old', state: 'planned', picture: art.rest, at: { col: 5, row: 1 }, text: 'Closed but whole for thirty days, in case we need to go back.' },
    { id: 'clear', title: 'Empty the old one', track: 'old', state: 'planned', picture: art.clear, at: { col: 5, row: 2 }, text: 'Only after thirty quiet days, and only after someone says so.' },
  ],
  edges: [
    { from: 'count', to: 'shelves', track: 'new', label: 'how many' }, { from: 'count', to: 'copy', track: 'move', label: 'the full list' }, { from: 'count', to: 'whole', track: 'old' },
    { from: 'shelves', to: 'twice', track: 'new' }, { from: 'twice', to: 'compare', track: 'new' }, { from: 'whole', to: 'same', track: 'old' }, { from: 'copy', to: 'compare', track: 'move' },
    { from: 'same', to: 'compare', track: 'old', label: 'one or both' }, { from: 'compare', to: 'open', track: 'move' }, { from: 'open', to: 'rest', track: 'old' }, { from: 'rest', to: 'clear', track: 'old', label: '30 days' },
  ],
  notes: [
    { id: 'n-copy', on: 'copy', kind: 'explain', text: 'The side of the block fills as the years arrive. Old photos never change, so they can go first.' },
    { id: 'n-twice', on: 'twice', kind: 'why', text: 'Without this, every photo taken during the move would be left behind.' },
    { id: 'n-open', on: 'open', kind: 'tip', text: 'Try the lever on ten people first, for a day.', more: 'If one of them sees a missing photo, the lever goes back and nobody else notices.' },
  ],
  story: [
    { title: 'Moving a house people live in', chapter: 'The plan', node: 'count', say: 'The old storage is full. The photos have to move while thousands of people keep opening them.' },
    { title: 'Two homes for a while', chapter: 'Side by side', frame: ['shelves', 'twice', 'copy'], node: 'twice', say: 'New photos are saved in both places. Behind them, the old ones follow year by year.' },
    { title: 'Ten years, oldest first', chapter: 'Side by side', node: 'copy', scene: 'years', say: 'The early years are small and never change. They went first, and showed us how long the rest will take.' },
    { title: 'One thing we need from you', chapter: 'Side by side', node: 'same', say: 'Some people sent the same photo twice. Do both copies move?' },
    { title: 'One lever', chapter: 'The switch', node: 'open', scene: 'visit', say: 'When both sides are equal, one lever changes where photos come from. It can go back just as fast.' },
    { title: 'Nothing thrown away in a hurry', chapter: 'The switch', node: 'clear', frame: ['open', 'rest', 'clear'], say: 'The old storage rests for thirty days. Only then is it emptied.' },
  ],
}
export const scenes = [
  { node: 'copy', scene: { id: 'years', kind: 'chart', chart: 'bar', title: 'Ten years, oldest first', text: 'Photos of each year, and how many have arrived.', unit: 'thousand photos', labels: ['2011', '2012', '2013', '2014', '2015', '2016', '2017', '2018', '2019', '2020'], series: [{ name: 'In the old storage', values: [9, 14, 22, 31, 38, 45, 52, 58, 67, 76], color: '#EDA92F' }, { name: 'In the new storage', values: [9, 14, 22, 31, 38, 21, 0, 0, 0, 0], color: '#3C8DBB' }] } },
  { node: 'open', scene: { id: 'visit', kind: 'flow', title: 'Someone opens a photo', text: 'What happens after the switch, and what happens if a photo is not there.', parts: [
    { id: 'person', title: 'Someone', kind: 'person', text: 'They open a photo from their holiday. They should notice nothing.' }, { id: 'lever', title: 'The lever', kind: 'gateway', text: 'Knows which storage to ask first.' },
    { id: 'fresh', title: 'New storage', kind: 'database', text: 'Has every photo once the comparison is done.', at: { col: 2, row: -0.6 } }, { id: 'former', title: 'Old storage', kind: 'database', text: 'Closed for new photos, and still able to answer for thirty days.', at: { col: 2, row: 0.6 } } ],
    links: [{ id: 'ask', from: 'person', to: 'lever', label: 'open' }, { id: 'first', from: 'lever', to: 'fresh', label: 'ask first' }, { id: 'then', from: 'lever', to: 'former', label: 'if missing' }],
    steps: [{ title: 'A photo is opened', text: 'The app asks for it as it always did.', focus: ['person', 'lever'], send: ['ask'] }, { title: 'The new storage answers', text: 'This is what nearly everyone will see.', focus: ['lever', 'fresh'], send: ['first'] }, { title: 'The old one is still there', text: 'If a photo is missing, the old storage answers and the gap is written down.', focus: ['lever', 'former'], send: ['then'] }] } },
]
export const people = [{ id: 'main', name: 'Claude', state: 'finished', tools: 22, from: 200 }, { id: 'aya', name: 'Aya', node: 'copy', state: 'finished', tools: 31, from: 190 }, { id: 'leo', name: 'Leo', node: 'twice', state: 'finished', tools: 18, from: 150, to: 40 }]
export const times = { count: [200, 170], shelves: [168, 120], whole: [165, 160], twice: [118, 40], copy: [110], same: [35] }
