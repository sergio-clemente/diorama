/** Ink drawings for the research journal: plants and moths, drawn with a few strokes and a wash of colour. */
export const INK = '#22352B'
const n = v => +v.toFixed(1)
const random = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
export const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`
const pen = (d, w = 2, extra = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const wash = (d, color, o = 1) => `<path d="${d}" fill="${color}" opacity="${o}"/>`
const both = (d, color, w = 2) => `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const dot = (x, y, r, fill = INK, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" ${extra}/>`

/** A moth seen from above, wings open. `s` 1 is about 60 wide. */
export function moth(x, y, s = 1, turn = 0, { fore = '#C9B48C', hind = '#E3B7A6', w = 2, ghost = false } = {}) {
  const wing = m => `<g transform="scale(${m} 1)">
    <path d="M3 3 C14 6 25 11 24 18 C22 25 10 23 3 13Z" fill="${ghost ? 'none' : hind}"/><path d="M3 -5 C13 -17 27 -20 33 -16 C33 -6 24 6 4 5Z" fill="${ghost ? 'none' : fore}"/>
    ${ghost ? '' : `<path d="M14 -13 C17 -7 17 -2 14 4 M24 -17 C27 -11 26 -6 22 -1" fill="none" stroke-width="${w * 0.6}"/><circle cx="20" cy="-8" r="2.6" fill="${INK}" stroke="none"/><path d="M9 17 C14 19 19 17 21 13" fill="none" stroke-width="${w * 0.6}"/>`}
    <path d="M1.5 -11 C5 -18 10 -21 14 -22" fill="none" stroke-width="${w * 0.8}"/></g>`
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${ghost ? 'stroke-dasharray="1 4.5"' : ''}>${wing(1)}${wing(-1)}<path d="M0 -11 C4 -9 4 12 0 19 C-4 12 -4 -9 0 -11Z" fill="${ghost ? 'none' : '#8A7455'}"/></g>`
}
/** Evening primrose from the front. */
export const flower = (x, y, s = 1, color = '#F0D55E') => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round">${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0 -2 C-13 -8 -13 -20 -5 -20 Q-1 -20 0 -16 Q1 -20 5 -20 C13 -20 13 -8 0 -2Z" fill="${color}"/>`).join('')}<circle r="3.6" fill="#8FA24A"/></g>`
/** A street lamp on a curved arm; `on` is the colour of its light. */
export const lamp = (x, y, s = 1, on = '#FFF6D0') => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" fill="none">${on ? `<path d="M10 -40 L-8 0 H46 L28 -40Z" fill="${on}" stroke="none" opacity=".85"/>` : ''}<path d="M-14 0 V-46 C-14 -56 0 -56 10 -52"/><path d="M8 -52 H30 L26 -42 H12Z" fill="#5C7568"/><path d="M-20 0 H-8"/></g>`

const blade = (x, h, lean, w, color, o = 1) => `<path d="M${n(x - w)} 0 Q${n(x + lean * 0.25)} ${n(-h * 0.6)} ${n(x + lean)} ${n(-h)} Q${n(x + lean * 0.4 + w)} ${n(-h * 0.5)} ${n(x + w)} 0Z" fill="${color}" opacity="${o}"/>`
function umbel(x, h, lean, r) {
  const tx = x + lean, ty = -h
  let s = pen(`M${n(x)} 0 Q${n(x + lean * 0.2)} ${n(-h * 0.55)} ${n(tx)} ${n(ty)}`, 2.4)
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (0.1 + 0.8 * (i / 10)), L = 34 + 10 * Math.sin(a), px = tx - Math.cos(a) * L * 1.25, py = ty - Math.sin(a) * L
    s += pen(`M${n(tx)} ${n(ty)} Q${n(tx + (px - tx) * 0.3)} ${n(py + 8)} ${n(px)} ${n(py)}`, 1.3)
    for (let k = 0; k < 5; k++) s += dot(px + (r() - 0.5) * 13, py - r() * 7, 2.2, '#FBFCF7', `stroke="${INK}" stroke-width="1"`)
  }
  const ly = -h * 0.42, lx = x + lean * 0.22
  return s + leafy(lx, ly, 46, -30) + leafy(lx, ly - 30, 40, 205)
}
function leafy(x, y, len, turn) {
  let s = `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})">${pen(`M0 0 L${len} 0`, 1.5)}`
  for (let i = 1; i < 6; i++) { const px = (len * i) / 6, L = 15 * (1 - i / 8); s += both(`M${n(px)} 0 q${n(L * 0.5)} ${n(-L * 0.9)} ${n(L)} ${n(-L)} q${n(-L * 0.1)} ${n(L * 0.8)} ${n(-L)} ${n(L)}Z M${n(px)} 0 q${n(L * 0.5)} ${n(L * 0.9)} ${n(L)} ${n(L)} q${n(-L * 0.1)} ${n(-L * 0.8)} ${n(-L)} ${n(-L)}Z`, '#A9BE86', 1) }
  return `${s}</g>`
}
export function fern(x, y, len, turn, color, w = 0) {
  let s = `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 0 Q${len * 0.1} ${-len * 0.5} 0 ${-len}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`
  for (let i = 0; i < 17; i++) {
    const t = 0.1 + (i / 17) * 0.88, py = -len * t, px = len * 0.2 * t * (1 - t), L = len * 0.34 * Math.sin(Math.PI * (0.18 + 0.82 * (1 - t))) + 3
    for (const m of [1, -1]) s += `<path d="M${n(px)} ${n(py)} q${n(m * L * 0.5)} ${n(-L * 0.42)} ${n(m * L)} ${n(-L * 0.34)} q${n(-m * L * 0.4)} ${n(L * 0.42)} ${n(-m * L)} ${n(L * 0.34 + len * 0.028)}Z" fill="${color}" ${w ? `stroke="${INK}" stroke-width="${w}"` : ''}/>`
  }
  return `${s}</g>`
}
function primrose(x, h, lean, r) {
  let s = pen(`M${n(x)} 0 Q${n(x - lean * 0.2)} ${n(-h * 0.5)} ${n(x + lean)} ${n(-h)}`, 2.8)
  for (let i = 0; i < 8; i++) {
    const t = 0.16 + i * 0.09, px = x + lean * t * t, py = -h * t, m = i % 2 ? 1 : -1, L = 48 - i * 3
    s += both(`M${n(px)} ${n(py)} q${n(m * L * 0.4)} ${n(-L * 0.55)} ${n(m * L)} ${n(-L * 0.5)} q${n(-m * L * 0.35)} ${n(L * 0.45)} ${n(-m * L)} ${n(L * 0.5)}Z`, i % 3 ? '#A9BE86' : '#93AE77', 1.5)
  }
  return s + flower(n(x + lean - 17), n(-h + 14), 0.95) + flower(n(x + lean + 17), n(-h + 4), 1.05) + flower(n(x + lean), n(-h - 16), 0.85, '#F5E07C') + (r() > 2 ? '' : both(`M${n(x + lean + 4)} ${n(-h - 34)} q6 -10 2 -18 q-8 6 -2 18Z`, '#D8C75A', 1.4))
}
/** The bank of plants along the foot of the page. */
export function meadow(seed, near) {
  const r = random(seed), W = 1600, H = 420
  let s = ''
  if (near) { for (let i = 0; i < 150; i++) s += blade(r() * W, 40 + r() * r() * 130, (r() - 0.5) * 60, 2 + r() * 2.5, ['#7E9A63', '#66855A', '#94AC70'][i % 3], 0.9) } else {
    for (let i = 0; i < 80; i++) s += blade(r() * W, 60 + r() * 170, (r() - 0.5) * 80, 2 + r() * 2, '#B4C6A0', 0.75)
    for (const [x, h, l] of [[64, 300, 26], [168, 215, -22], [1330, 250, 24], [1462, 330, -26], [1560, 235, 10], [660, 130, 20]]) s += umbel(x, h, l, r)
    for (const [x, h, l] of [[112, 190, -14], [265, 150, 26], [1392, 170, 16], [1515, 190, -18], [905, 105, 14]]) s += primrose(x, h, l, r)
    s += fern(24, 0, 210, -14, '#8CA673', 1) + fern(1588, 0, 200, 16, '#8CA673', 1)
  }
  return svg(W, H, `<g transform="translate(0 ${H})">${s}</g>`)
}
/** The page itself: contour lines of the meadows, pencilled and pale. */
export function page() {
  const r = random(5)
  let s = ''
  for (const [cx, cy, k] of [[260, 260, 1], [1240, 330, 1.25], [780, 800, 1.1], [1500, 900, 0.8]]) for (let i = 1; i < 8; i++) {
    const R = i * 38 * k, p = Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2, q = R * (1 + 0.16 * Math.sin(a * 2 + cx) + 0.1 * Math.sin(a * 3 + cy)); return [cx + Math.cos(a) * q * 1.35, cy + Math.sin(a) * q] })
    s += `<path d="${smooth(p)}" fill="none" stroke="#9FB29A" stroke-width="${i % 4 === 0 ? 2 : 1.1}" opacity=".4"/>`
  }
  for (let i = 0; i < 60; i++) s += dot(r() * 1700, r() * 1062, 1 + r() * 1.6, '#93A68C', 'opacity=".35"')
  return svg(1700, 1062, s)
}
/** A closed soft line through points. */
export function smooth(p) {
  const at = i => p[(i + p.length) % p.length]
  let d = `M${n(p[0][0])} ${n(p[0][1])}`
  p.forEach((_, i) => { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += ` C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}` })
  return `${d}Z`
}
/** A sun print of a fern, taped to the page. */
export const sunprint = () => svg(300, 380, `<g transform="rotate(5 150 190)"><rect x="34" y="34" width="236" height="318" fill="${INK}" opacity=".16"/><rect x="28" y="26" width="236" height="318" fill="#F4F6EE"/><rect x="40" y="38" width="212" height="294" fill="#1F4F86"/><rect x="40" y="38" width="212" height="294" fill="#173E70" opacity=".5"/>${fern(150, 318, 250, 4, '#DCE9F2')}${fern(104, 322, 150, -20, '#A9C6DE')}${fern(196, 322, 140, 24, '#A9C6DE')}<rect x="102" y="12" width="88" height="28" fill="#D9C98F" opacity=".85" transform="rotate(-4 146 26)"/></g>`)

/** The small drawings on the cards, 130 by 76. */
const card = body => svg(130, 76, body)
const lines = (x, y, w, k, gap = 6) => Array.from({ length: k }, (_, i) => pen(`M${x} ${y + i * gap} h${w - (i % 3 === 2 ? w * 0.35 : 0)}`, 1.3, 'opacity=".7"')).join('')
export const cards = {
  question: card(lamp(48, 70, 1.05) + moth(100, 24, 0.55, 24) + pen('M84 40 q-6 6 -10 4 M74 44 q-5 -3 -8 2', 1.4, 'stroke-dasharray="1 5"')),
  notebooks: card(both('M22 62 h64 v-10 h-64Z', '#C7879A') + both('M28 52 h62 v-11 h-62Z', '#7F96C4') + both('M20 41 h64 v-11 h-64Z', '#A9BE86') + both('M30 30 h56 v-9 h-56Z', '#E3CF85') + pen('M28 57 h10 M34 47 h10 M26 36 h10', 1.5) + both('M96 62 L112 18 l6 2 L102 64 l-7 6Z', '#E3CF85') + pen('M110 24 l6 2', 1.5)),
  names: card(moth(50, 38, 1.05, 0) + both('M88 26 h32 v24 h-32 l-8 -12Z', '#FBFCF7') + dot(89, 38, 1.8) + lines(96, 33, 19, 3) + pen('M80 38 q-6 3 -8 0', 1.2)),
  reading: card(both('M65 22 C52 12 32 12 18 18 V62 C32 56 52 56 65 66 C78 56 98 56 112 62 V18 C98 12 78 12 65 22Z', '#FBFCF7') + pen('M65 22 V66') + lines(27, 27, 28, 5) + lines(75, 27, 28, 2) + both('M78 52 q10 -16 22 -12 q-4 12 -22 12Z', '#A9BE86', 1.4)),
  visit: card(pen('M56 76 Q58 62 56 50', 2.4) + flower(56, 42, 1.25) + moth(90, 28, 0.78, -62) + both('M56 66 q12 -10 20 -4 q-8 8 -20 4Z', '#A9BE86', 1.4)),
  moths: card(pen('M8 66 H122', 1.8) + pen('M15 66 v-4 M33 66 v-4 M60 66 v-4 M100 66 v-4', 1.6) + moth(100, 36, 0.72) + moth(60, 45, 0.44) + moth(33, 51, 0.28, 0, { w: 2.6 }) + moth(15, 55, 0.17, 0, { w: 3.6 })),
  visits: card(pen('M34 76 Q36 58 34 40', 2.4) + flower(34, 34, 1.15) + pen('M70 24 v24 M78 24 v24 M86 24 v24 M94 24 v24 M66 44 L98 28 M106 24 v24 M114 24 v24', 2.2)),
  half: card(`<clipPath id="a"><rect x="0" y="0" width="65" height="76"/></clipPath><g clip-path="url(#a)">${moth(65, 38, 1.55, 0, { w: 1.5 })}</g><clipPath id="b"><rect x="65" y="0" width="65" height="76"/></clipPath><g clip-path="url(#b)">${moth(65, 38, 1.55, 0, { w: 1.5, ghost: true })}</g>`),
  pollen: card(both('M20 58 C28 22 62 8 92 16 C88 38 62 56 20 58Z', '#C9B48C') + `<circle cx="68" cy="34" r="21" fill="#FBFCF7" stroke="${INK}" stroke-width="3.2"/>` + pen('M84 50 L102 68', 6) + [[60, 28], [72, 26], [66, 38], [77, 38], [58, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#F0D55E" stroke="${INK}" stroke-width="1.4"/>`).join('')),
  seven: card(both('M22 30 Q40 14 62 22 T106 26 Q116 44 98 56 T48 62 Q18 56 22 30Z', '#DCE6CB') + pen('M36 36 Q50 26 66 32 T94 36 Q98 46 86 50 T54 52 Q34 50 36 36Z', 1.2, 'opacity=".6"') + pen('M66 50 V12', 2.4) + both('M66 12 h30 l-7 9 l7 9 h-30Z', '#C7879A') + pen('M74 16 h9 l-5 11', 2)),
  light: card(lamp(56, 72, 1.15, '#F6C667') + flower(100, 60, 0.6) + flower(24, 62, 0.5) + moth(102, 28, 0.5, -30)),
  web: card(both('M65 28 C74 16 92 12 118 18 C112 24 112 32 114 40 C106 36 100 38 96 46 C88 40 82 42 78 50 L65 58 L52 50 C48 42 42 40 34 46 C30 38 24 36 16 40 C18 32 18 24 12 18 C38 12 56 16 65 28Z', '#A79B8C') + both('M58 30 L56 14 L64 22 h2 L74 14 L72 30 Q65 38 58 30Z', '#8A7C6C') + dot(62, 28, 1.5) + dot(68, 28, 1.5)),
  doubt: card(pen('M65 68 V16 M50 68 H80 M28 22 L102 16', 2.6) + pen('M28 22 L16 46 M28 22 L40 46 M102 16 L90 40 M102 16 L114 40', 1.4) + both('M12 46 h32 q-4 12 -16 12 t-16 -12Z', '#A9BE86') + both('M86 40 h32 q-4 12 -16 12 t-16 -12Z', '#C7879A')),
  paper: card(both('M36 8 h46 l14 14 v50 h-60Z', '#FBFCF7') + pen('M82 8 v14 h14') + lines(44, 26, 36, 3) + both('M46 64 v-12 h8 v12Z M58 64 v-18 h8 v18Z M70 64 v-8 h8 v8Z', '#7F96C4', 1.5)),
  town: card(both('M12 70 V44 L26 30 L40 44 V70Z', '#E3CF85') + both('M44 70 V34 L62 18 L80 34 V70Z', '#C7879A') + both('M84 70 V46 L100 32 L116 46 V70Z', '#A9BE86') + both('M57 70 v-14 h10 v14Z M56 38 h12 v10 h-12Z M22 50 h9 v8 h-9Z M95 52 h10 v8 h-10Z', '#FBFCF7', 1.5) + pen('M6 70 H124')),
  answer: card(lamp(40, 72, 1.1, '#F6C667') + flower(92, 48, 1.1) + pen('M92 76 V62', 2.4) + moth(100, 20, 0.6, 18) + flower(114, 62, 0.6)),
}
/** Pictures for the parts of a scene, 118 by 78. */
const part = body => svg(118, 78, body)
export const parts = {
  moth: part(moth(59, 38, 1.35, 0, { w: 1.7 })),
  flower: part(pen('M59 78 Q61 62 59 48', 2.6) + flower(59, 34, 1.5)),
  seed: part([0, 1, 2, 3, 4].map(i => both(`M${26 + i * 16} ${50 - (i % 2) * 14} q8 -14 0 -22 q-10 8 0 22Z`, '#B79A5E', 1.8)).join('') + pen('M16 62 H102', 1.6)),
  caterpillar: part([0, 1, 2, 3, 4, 5].map(i => `<circle cx="${28 + i * 12}" cy="${46 - Math.sin(i * 0.9) * 9}" r="10" fill="${i % 2 ? '#93AE77' : '#B4C68C'}" stroke="${INK}" stroke-width="2"/>`).join('') + dot(92, 50, 1.8) + pen('M10 62 Q60 72 112 58', 2.2)),
  bat: part(`<g transform="translate(-6 0)">${both('M65 28 C74 16 92 12 118 18 C112 24 112 32 114 40 C106 36 100 38 96 46 C88 40 82 42 78 50 L65 58 L52 50 C48 42 42 40 34 46 C30 38 24 36 16 40 C18 32 18 24 12 18 C38 12 56 16 65 28Z', '#A79B8C')}${both('M58 30 L56 14 L64 22 h2 L74 14 L72 30 Q65 38 58 30Z', '#8A7C6C')}${dot(62, 28, 1.5)}${dot(68, 28, 1.5)}</g>`),
  bird: part(both('M24 44 C30 24 56 20 72 30 L92 24 L84 38 C82 56 50 62 24 44Z', '#C7879A') + both('M24 44 L10 46 L24 38Z', '#E3CF85') + pen('M48 58 v10 M58 57 v10 M42 42 q14 -8 24 2', 2) + dot(34, 36, 2)),
  lamp: part(lamp(44, 74, 1.15)),
  swab: part(moth(34, 40, 0.8, -20) + pen('M60 56 L104 16', 3) + `<ellipse cx="58" cy="58" rx="8" ry="5" transform="rotate(-42 58 58)" fill="#FBFCF7" stroke="${INK}" stroke-width="2"/>`),
  slide: part(both('M16 30 h86 v24 h-86Z', '#D4E3E6') + `<circle cx="60" cy="42" r="9" fill="#F0D55E" stroke="${INK}" stroke-width="1.8"/>` + pen('M24 36 h14 M24 42 h10', 1.3)),
  microscope: part(both('M50 10 l12 -4 l12 32 l-12 4Z', '#7F96C4') + pen('M72 18 C96 26 96 56 74 64 M44 48 h34', 3.4) + both('M34 64 h52 v8 h-52Z', '#5C7568')),
  key: part(both('M22 10 h54 v58 h-54Z', '#FBFCF7') + `<circle cx="36" cy="24" r="6" fill="#F0D55E" stroke="${INK}" stroke-width="1.6"/><circle cx="36" cy="42" r="6" fill="#C7879A" stroke="${INK}" stroke-width="1.6"/><circle cx="36" cy="58" r="4.5" fill="#A9BE86" stroke="${INK}" stroke-width="1.6"/>` + pen('M50 24 h18 M50 42 h18 M50 58 h14', 1.5)),
  table: part(both('M18 12 h82 v56 h-82Z', '#FBFCF7') + pen('M18 26 h82 M18 40 h82 M18 54 h82 M46 12 v56 M73 12 v56', 1.5) + pen('M54 20 h10 M81 20 h10', 2)),
}
