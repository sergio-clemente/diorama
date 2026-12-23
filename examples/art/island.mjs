/** Lantern Isle: the ground the plan stands on, its landmarks, and the sea around it. Flat shapes, one light from the left. */
import { smooth, svg } from './ink.mjs'
const n = v => +v.toFixed(1)
const random = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const C = { ink: '#123B47', white: '#FFFDF6', sand: '#F6E3B4', coral: '#FF7A59', red: '#D9553B', sun: '#FFC93C', wood: '#B9814F', dark: '#8A5A36', sky: '#8FD3DB', teal: '#2FA58E', leaf: '#4F9C6B', pine: '#39805C', stone: '#D8D6C8', shade: '#B4B7AC' }
const p = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
const line = (d, w = 2.5, color = C.ink) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const o = (x, y, r, fill) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}"/>`
const shadow = (x, y, rx, ry = 6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C.ink}" opacity=".2"/>`
const pine = (x, y, s = 1) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})">${shadow(3, 1, 13, 4)}<path d="M-2 0h4v-8h-4Z" fill="${C.dark}"/><path d="M0 -40L13 -6H-13Z" fill="${C.pine}"/><path d="M0 -40L-13 -6H-2Z" fill="${C.leaf}"/></g>`
const bush = (x, y, s = 1, a = '#5DAA72') => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})">${shadow(2, 1, 16, 4)}<circle cx="-6" cy="-8" r="9" fill="${a}"/><circle cx="6" cy="-7" r="8" fill="${C.pine}"/><circle cx="0" cy="-14" r="8.5" fill="${a}"/></g>`

/** The island, on the grid of the plan (244 by 176 to a cell), with a rim of water all round. */
const cols = 8.05, rows = 4.9, rim = 0.7
export const land = { at: { col: -0.92 - rim, row: -0.98 - rim }, size: { cols: cols + 2 * rim, rows: rows + 2 * rim } }
export function island() {
  const W = cols * 244, H = rows * 176, r = random(12)
  // Coast, clockwise from the north-west; the bay on the south side is where the ferry lands.
  const coast = [[90, 230], [250, 92], [480, 66], [760, 84], [1010, 48], [1260, 88], [1450, 150], [1560, 270], [1600, 400], [1530, 520], [1480, 660], [1310, 748], [1080, 770], [880, 740], [740, 690], [640, 600], [520, 560], [430, 610], [400, 720], [250, 760], [120, 680], [60, 520], [40, 370]]
  const grow = k => coast.map(([x, y]) => [W * 0.42 + (x - W * 0.42) * k, H * 0.48 + (y - H * 0.48) * (k + (k - 1) * 0.9)])
  const isle = [[1690, 330], [1790, 290], [1890, 330], [1925, 430], [1900, 550], [1905, 660], [1850, 760], [1740, 775], [1665, 710], [1680, 590], [1660, 450]]
  const isleGrow = k => isle.map(([x, y]) => [1788 + (x - 1788) * k, 530 + (y - 530) * k])
  let s = ''
  for (const [k, c, a] of [[1.085, '#4FB0B0', 0.4], [1.05, '#7CCBC2', 0.55]]) s += p(smooth(grow(k)), c, `opacity="${a}"`) + p(smooth(isleGrow(1 + (k - 1) * 3)), c, `opacity="${a}"`)
  s += `<g transform="translate(0 12)" opacity=".3">${p(smooth(grow(1.005)), C.ink)}${p(smooth(isleGrow(1.01)), C.ink)}</g>`
  s += p(smooth(grow(1)), C.sand) + p(smooth(isle), C.sand)
  s += p(smooth(grow(0.955)), '#A9D68F') + p('M1700 350 Q1790 300 1880 350 T1885 500 Q1800 580 1705 520 T1700 350Z', '#A9D68F')
  // Meadows, a field and the hill in the north.
  s += p('M170 300 Q330 170 560 190 T820 250 Q760 380 560 370 T230 420 Q130 380 170 300Z', '#97CB84') + p('M900 560 Q1080 470 1290 520 T1420 610 Q1320 690 1110 700 T900 560Z', '#97CB84')
  s += p('M1120 150 Q1210 60 1330 128 T1480 250 Q1420 300 1290 280 T1120 150Z', '#7FBB7A') + p('M1170 160 Q1230 96 1310 140 Q1270 190 1240 250 Q1180 220 1170 160Z', '#93CB88')
  for (let i = 0; i < 6; i++) s += line(`M${556 + i * 19} ${244 - i * 3} l34 -56`, 8, i % 2 ? '#E9D27A' : '#D7BF62')
  // The causeway to the lighthouse.
  s += line('M1560 430 Q1630 452 1690 438', 30, C.sand) + line('M1560 430 Q1630 452 1690 438', 14, '#E6CC93')
  // Rocks, reeds and trees stand where no step does.
  for (const [x, y, k] of [[1600, 560, 1.1], [1628, 548, 0.7], [58, 610, 1], [1500, 700, 0.9], [560, 588, 0.8], [1922, 640, 1], [1012, 60, 0.8]]) s += `<g transform="translate(${x} ${y}) scale(${k})">${p('M-20 8 L-14 -8 L0 -14 L14 -6 L20 8Z', C.shade)}${p('M-20 8 L-14 -8 L0 -14 L-4 8Z', C.stone)}</g>`
  const trees = [[390, 130], [414, 118], [440, 134], [700, 118], [724, 130], [140, 330], [120, 348], [330, 470], [352, 482], [1390, 170], [1412, 186], [1366, 190], [1440, 212], [150, 600], [176, 612], [1360, 690], [1386, 700], [1836, 340], [1856, 352], [1022, 712], [1046, 722], [1100, 108]]
  for (const [x, y] of trees.sort((a, b) => a[1] - b[1])) s += pine(x, y, 0.85 + r() * 0.4)
  for (const [x, y, k] of [[300, 690, 1], [520, 118, 1.1], [1200, 730, 1], [1500, 330, 0.9], [96, 460, 0.9], [830, 100, 0.9], [1880, 480, 0.8], [360, 300, 0.9], [1320, 330, 0.8]]) s += bush(x, y, k)
  for (let i = 0; i < 46; i++) { const x = 180 + r() * 1240, y = 190 + r() * 440; if (y < 540 || x > 820 || x < 380) s += o(x, y, 2.2 + r(), ['#FFFDF6', '#FFC93C', '#FF9A76'][i % 3]) }
  return svg(W, H, s).replace(/viewBox="[^"]+"/, `viewBox="${-rim * 244} ${-rim * 176} ${land.size.cols * 244} ${land.size.rows * 176}"`)
}
/** Rows of small waves, and a few boats. */
export function sea() {
  const r = random(8)
  let s = ''
  for (let i = 0; i < 90; i++) { const x = r() * 1700, y = r() * 1062, w = 16 + r() * 20; s += `<path d="M${n(x)} ${n(y)} q${n(w / 4)} -7 ${n(w / 2)} 0 t${n(w / 2)} 0" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="${n(0.12 + r() * 0.2)}"/>` }
  return svg(1700, 1062, s)
}
const boat = (x, y, s, sail) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 14 q34 14 70 0" fill="none" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>${p('M-28 0 H30 L20 13 H-20Z', C.white)}${p('M-28 0 H30 L27 4 H-25Z', C.coral)}${p('M2 -46 V-4 H30Z', sail)}${p('M-2 -38 V-4 H-20Z', C.white)}${line('M0 -48 V0', 2.5)}</g>`
export const boats = () => svg(1700, 1062, boat(150, 900, 1.15, C.sun) + boat(1500, 930, 1, C.coral) + boat(905, 995, 0.8, C.white) + boat(1600, 130, 0.75, C.sun) + [[330, 960], [350, 948], [1330, 110], [1352, 122]].map(([x, y]) => line(`M${x - 9} ${y - 4} q5 -5 9 0 q4 -5 9 0`, 2.4, '#fff')).join(''))

const mark = body => svg(138, 100, body)
const windows = (x, y, cols, rows, dx, dy, c = C.sun) => Array.from({ length: cols * rows }, (_, i) => `<rect x="${x + (i % cols) * dx}" y="${y + Math.floor(i / cols) * dy}" width="7" height="9" rx="1.5" fill="${c}"/>`).join('')
const flag = (x, y, c) => line(`M${x} ${y} v-18`, 2.2) + p(`M${x} ${y - 18} h15 l-4 5 l4 5 h-15Z`, c)
const lantern = (x, y, c = C.sun) => o(x, y, 4.4, c) + p(`M${x - 2.5} ${y - 6.5} h5 v3 h-5Z`, C.ink)
const string = (x1, y1, x2, y2, k) => { const c = y => (y1 + y2) / 2 + y; const at = t => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * (x1 + x2) / 2 + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * c(18) + t * t * y2]; return line(`M${x1} ${y1} Q${(x1 + x2) / 2} ${c(18)} ${x2} ${y2}`, 1.6) + Array.from({ length: k }, (_, i) => { const [x, y] = at((i + 1) / (k + 1)); return lantern(n(x), n(y + 5), [C.sun, C.coral, C.white][i % 3]) }).join('') }
export const landmarks = {
  hall: mark(shadow(69, 92, 52) + p('M26 92 V50 H112 V92Z', C.white) + p('M26 92 V50 H48 V92Z', '#E8E2D0') + p('M18 52 L69 24 L120 52Z', C.coral) + p('M18 52 L69 24 L52 52Z', C.red) + p('M60 30 V12 H78 V30Z', C.white) + p('M56 13 L69 2 L82 13Z', C.red) + o(69, 21, 5, C.sun) + p('M60 92 V72 Q69 62 78 72 V92Z', C.ink) + windows(33, 62, 2, 1, 13, 0) + windows(90, 62, 2, 1, 12, 0)),
  tide: mark(shadow(69, 92, 38) + p('M44 92 L52 26 H86 L94 92Z', C.stone) + p('M44 92 L52 26 H64 L62 92Z', C.white) + p('M48 26 Q69 2 90 26Z', C.teal) + `<circle cx="69" cy="46" r="15" fill="${C.white}" stroke="${C.ink}" stroke-width="3"/>` + line('M69 46 V37 M69 46 L76 49', 2.6) + p('M50 72 q5 -5 9.5 0 t9.5 0 t9.5 0 t9.5 0 v8 h-38Z', C.sky) + flag(69, 14, C.sun)),
  ferry: mark(p('M4 82 q8 -7 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t18 0 V100 H4Z', '#5FBDBB') + p('M16 62 H124 L112 86 H30Z', C.white) + p('M16 62 H124 L121 69 H19Z', C.coral) + p('M36 62 V44 H104 V62Z', C.white) + p('M36 62 V44 H50 V62Z', '#E8E2D0') + windows(55, 49, 4, 1, 12, 0, C.sky) + p('M48 44 V32 H82 V44Z', C.teal) + p('M88 44 V24 H99 V44Z', C.sun) + p('M88 30 H99 V35 H88Z', C.ink) + o(108, 18, 5, '#ffffffaa') + o(117, 11, 3.5, '#ffffff88') + p('M4 90 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t18 0 V100 H4Z', '#3FA0A4')),
  harbour: mark(p('M0 78 H138 V100 H0Z', '#5FBDBB') + p('M10 72 H128 V82 H10Z', C.wood) + p('M20 82 V96 M50 82 V96 M80 82 V96 M112 82 V96', 'none', `stroke="${C.dark}" stroke-width="6"`) + p('M22 72 V48 H54 V72Z', C.sun) + p('M22 72 V48 H34 V72Z', '#E8B22E') + p('M58 72 V56 H84 V72Z', C.coral) + line('M100 72 V14 M100 18 L62 28 M100 14 L116 30 M100 30 L74 25', 4.5) + p('M94 72 V54 H112 V72Z', C.teal) + line('M66 27 V44', 2) + p('M59 44 H73 V54 H59Z', C.white)),
  stage: mark(shadow(69, 93, 58) + p('M14 92 V76 H124 V92Z', C.dark) + p('M14 78 V72 H124 V78Z', C.wood) + p('M20 72 V26 Q69 -6 118 26 V72 H108 V34 Q69 12 30 34 V72Z', C.coral) + p('M30 34 Q69 12 108 34 V72 H30Z', C.ink) + p('M44 72 L56 30 H62 L66 72Z', C.sun, 'opacity=".5"') + p('M94 72 L82 30 H76 L72 72Z', C.sun, 'opacity=".5"') + p('M34 72 V52 H46 V72Z M92 72 V52 H104 V72Z', '#456') + o(69, 54, 5, C.white) + p('M63 72 q0 -13 6 -13 t6 13Z', C.white) + flag(20, 26, C.sun) + flag(118, 26, C.teal)),
  food: mark(shadow(69, 93, 58) + [[10, C.coral], [52, C.sun], [94, C.teal]].map(([x, c]) => p(`M${x + 3} 92 V56 H${x + 33} V92Z`, C.white) + p(`M${x + 3} 78 H${x + 33} V92 H${x + 3}Z`, C.wood) + p(`M${x - 2} 56 L${x + 5} 38 H${x + 31} L${x + 38} 56Z`, c) + p(`M${x + 8} 56 L${x + 12} 38 H${x + 18} V56Z M${x + 26} 56 V38 H${x + 31} L${x + 38} 56Z`, C.white, 'opacity=".75"') + o(x + 11, 74, 4, C.red) + o(x + 19, 74, 4, C.sun) + o(x + 26, 74, 4, C.leaf)).join('') + string(12, 20, 128, 20, 7) + line('M12 20 V38 M128 20 V38', 2.4)),
  power: mark(shadow(62, 93, 52) + line('M34 92 V30', 5, C.white) + `<g transform="translate(34 30)">${[20, 140, 260].map(a => `<path transform="rotate(${a})" d="M-2.5 0 Q-7 -14 0 -30 Q5 -14 2.5 0Z" fill="${C.white}" stroke="${C.ink}" stroke-width="1.2"/>`).join('')}<circle r="4" fill="${C.coral}"/></g>` + p('M56 78 L70 52 H124 L112 78Z', '#2B6C99') + line('M66 65 H118 M84 52 L74 78 M104 52 L93 78', 1.6, '#9CCBE8') + p('M80 78 h22 v14 h-22Z', C.teal) + p('M92 80 l-6 7 h5 l-2 5 l7 -7 h-5Z', C.sun)),
  acts: mark(shadow(69, 93, 30) + p('M62 92 L66 52 H72 L76 92Z', C.ink) + `<circle cx="69" cy="32" r="20" fill="${C.stone}"/><path d="M51 26 H87 M50 33 H88 M53 40 H85 M60 14 V50 M69 12 V52 M78 14 V50" stroke="${C.ink}" stroke-width="1.5" opacity=".55"/>` + p('M52 46 Q69 60 86 46 L82 56 H56Z', C.coral) + [[24, 44, C.sun], [112, 32, C.white]].map(([x, y, c]) => o(x, y, 6, c) + line(`M${x + 6} ${y} V${y - 24} l10 4`, 3, c)).join('')),
  water: mark(shadow(69, 93, 50) + line('M40 92 V34', 4.5, C.wood) + p('M4 40 Q40 -4 76 40 Q64 33 52 40 Q40 33 28 40 Q16 33 4 40Z', C.teal) + p('M28 40 Q32 16 40 18 Q48 16 52 40 Q40 33 28 40Z', C.white) + p('M86 92 V56 H118 V92Z', C.sky) + p('M86 92 V56 H96 V92Z', '#B9E6EA') + p('M82 58 Q102 40 122 58Z', C.coral) + line('M86 76 h-8 v5', 3.5) + p('M78 86 q-5 6 0 8 q5 -2 0 -8Z', '#3FA0A4')),
  weather: mark(shadow(69, 93, 40) + p('M42 92 V66 H96 V92Z', C.white) + p('M42 92 V66 H56 V92Z', '#E8E2D0') + p('M36 68 L69 48 L102 68Z', C.teal) + windows(66, 74, 2, 1, 14, 0) + line('M69 50 V10', 3.5) + p('M69 10 L112 16 V26 L69 32Z', C.coral) + p('M82 12 L92 13.5 V29 L82 30.5Z M102 14.5 L112 16 V26 L102 27.5Z', C.white) + line('M18 26 h22 q7 0 6 -6 q-3 -6 -8 -2 M10 38 h40', 3, C.white)),
  tickets: mark(shadow(69, 93, 44) + p('M34 92 V38 H104 V92Z', C.sun) + p('M34 92 V38 H48 V92Z', '#E8B22E') + p('M26 40 Q32 22 69 16 Q106 22 112 40Z', C.coral) + p('M48 27 Q58 18 69 16 V40 H46Z M90 27 Q104 32 112 40 H92Z', C.white, 'opacity=".8"') + p('M52 50 H94 V70 H52Z', C.ink) + o(73, 60, 6, C.white) + p('M64 70 q0 -7 9 -7 t9 7Z', C.teal) + p('M46 70 H100 V76 H46Z', C.wood) + p('M96 82 l22 -8 l4 11 l-22 8Z', C.white) + line('M112 77 l3 9', 1.5) + flag(69, 17, C.teal)),
  bell: mark(shadow(69, 93, 36) + p('M38 92 L46 30 H54 L48 92Z M100 92 L92 30 H84 L90 92Z', C.wood) + p('M40 78 H98 V84 H40Z', C.dark) + p('M34 32 L69 8 L104 32Z', C.teal) + p('M34 32 L69 8 L60 32Z', '#5CC2AC') + p('M56 62 Q58 36 69 36 Q80 36 82 62 L86 68 H52Z', C.sun) + o(69, 72, 5, C.ink)),
  lighthouse: mark(p('M69 14 L138 2 V32Z', C.sun, 'opacity=".55"') + p('M69 14 L0 2 V32Z', C.sun, 'opacity=".4"') + shadow(69, 94, 40) + p('M36 95 q33 -14 66 0Z', C.shade) + p('M50 90 L58 28 H80 L88 90Z', C.white) + p('M56.5 40 L55 52 H83 L81.5 40Z M53.5 64 L52 77 H86 L84.5 64Z', C.coral) + p('M52 28 H86 V23 H52Z', C.ink) + p('M59 23 V8 H79 V23Z', C.sun) + p('M56 9 L69 -1 L82 9Z', C.red) + p('M64 90 V80 Q69 74 74 80 V90Z', C.ink)),
  clean: mark(p('M8 88 Q69 72 130 88 L122 98 H16Z', C.sand) + p('M30 88 L38 50 H74 L82 88Z', C.teal) + p('M30 88 L38 50 H50 L46 88Z', '#5CC2AC') + p('M34 50 H78 V44 H34Z', C.ink) + p('M56 60 q12 -4 12 8 q-12 6 -12 -8 M56 60 q-9 2 -7 12', C.white) + line('M96 88 L112 30', 4, C.wood) + p('M88 92 L93 74 L104 77 L100 94Z', C.sun) + p('M20 88 q2 -9 11 -9 q0 9 -11 9Z', C.coral)),
}
/** Pictures for the parts of a scene. */
export const spots = {
  phone: svg(118, 78, p('M42 2 H76 Q80 2 80 6 V72 Q80 76 76 76 H42 Q38 76 38 72 V6 Q38 2 42 2Z', C.ink) + p('M42 10 H76 V68 H42Z', C.white) + p('M46 24 H72 V40 H46Z', C.sun) + line('M50 30 H68 M50 35 H62', 2) + p('M46 50 H72 V60 H46Z', C.coral)),
  gate: svg(118, 78, p('M20 74 V20 H30 V74Z M88 74 V20 H98 V74Z', C.wood) + p('M12 24 Q59 0 106 24 V34 Q59 12 12 34Z', C.coral) + string(30, 34, 88, 34, 4) + shadow(59, 75, 46, 3)),
}
