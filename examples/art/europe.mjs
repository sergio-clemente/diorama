/** Europe as a relief map, and a landmark for each city. The map is drawn from above and the board tilts it; what stands on it is drawn upright. */
export const INK = '#22304A', SEA = '#33719A', LAND = '#F1CC8B', GREEN = '#C3CB86', CLIFF = '#C08650', SNOW = '#FDF6E9', ROOF = '#D9603F', STONE = '#EBD3A6', WHITE = '#FFFDF6'
const mix = (a, b, k) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`
const f = n => +n.toFixed(1)

// The map -------------------------------------------------------------------------------------------------------------
/** Where each city is, and where it stands on the picture: a little further from its neighbours than in the world. */
export const CITIES = {
  lisbon: [-9.1, 38.7, 0, 60], barcelona: [2.2, 41.4, 470, 200], paris: [2.35, 48.9, 800, -60], amsterdam: [4.9, 52.4, 1130, -200], copenhagen: [12.6, 55.7, 1570, -210], berlin: [13.4, 52.5, 1870, -50],
  prague: [14.4, 50.1, 1600, 80], vienna: [16.4, 48.2, 1840, 270], venice: [12.3, 45.4, 1290, 225], rome: [12.5, 41.9, 960, 390], athens: [23.7, 38, 1480, 560],
}
const unlay = (x, y) => [x / 2 + y, y - x / 2]
export const CELL = [244, 244]
/** A city's place on the board's grid. */
export const cell = id => { const [, , x, y] = CITIES[id], [a, b] = unlay(x, y); return { col: +(a / CELL[0]).toFixed(3), row: +(b / CELL[1]).toFixed(3) } }
/** The world bent smoothly so that every city lands on its place (a thin plate spline). */
const bend = (() => {
  const src = Object.values(CITIES).map(([lon, lat]) => [lon * 0.65, -lat]), dst = Object.values(CITIES).map(([, , x, y]) => unlay(x, y)), n = src.length
  const U = (p, q) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; return d ? d * Math.log(d) : 0 }
  const A = [...src.map((p, i) => [...src.map((q, j) => U(p, q) + (i === j ? 0.6 : 0)), 1, ...p]), ...[0, 1, 2].map(k => [...src.map(p => [1, ...p][k]), 0, 0, 0])]
  const solve = b => { const m = A.map((r, i) => [...r, b[i] ?? 0]), N = m.length; for (let c = 0; c < N; c++) { let p = c; for (let r = c; r < N; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;[m[c], m[p]] = [m[p], m[c]]; for (let r = 0; r < N; r++) if (r !== c) { const k = m[r][c] / m[c][c]; for (let j = c; j <= N; j++) m[r][j] -= k * m[c][j] } } return m.map((r, i) => r[N] / r[i]) }
  const w = [0, 1].map(k => solve(dst.map(p => p[k])))
  return (lon, lat) => { const p = [lon * 0.65, -lat]; return w.map(v => src.reduce((s, q, i) => s + v[i] * U(p, q), v[n] + v[n + 1] * p[0] + v[n + 2] * p[1])) }
})()
const L = s => s.trim().split(/\s+/).map(p => p.split(',').map(Number))
const COASTS = {
  land: [
    L(`60,72 26,71 18,69 14,67 11,64 8,63 5,62 5,60 5.5,59 7,58 8.5,58.2 10.5,59.3 11.2,59 11.5,58 12.5,56.6 12.9,55.5 14.2,55.4 15.8,56.2 16.6,57.5 17,58.6 18.8,59.8 17.3,61 17.5,62.5 20,64 22,65.7 25,65 22,63 21.3,61 23,59.9 26,60.3 29.5,60 27,59.4 23.5,59.2 24,58.3 24.3,57.2 22.5,57.6 21,56.8 21,55.5 20,54.5 18.6,54.5 16.5,54.5 14.2,54 12.5,54.4 11,54 10,54.6 10,55.5 10.5,56.5 10.5,57.6 8.3,57 8.2,55.6 8.8,54.3 8,53.6 6.5,53.5 5,53.2 4.3,52.2 3.5,51.5 1.7,50.9 1.4,50.1 0.2,49.6 -1.2,49.4 -1.8,49.7 -1.5,48.7 -3.2,48.8 -4.7,48.4 -4.2,47.8 -2.4,47.3 -1.2,46 -1.2,44.6 -1.6,43.4 -4,43.5 -7.8,43.7 -9.2,43 -8.8,41.5 -9,39.8 -9.5,38.8 -8.8,38.3 -8.9,37 -7.4,37.1 -6.3,36.7 -5.5,36 -4.3,36.7 -2,36.8 -0.7,37.7 0.1,38.8 -0.3,39.6 0.8,40.9 2.2,41.4 3.2,42.2 3.1,43.1 4.8,43.4 6.4,43.2 7.6,43.8 8.9,44.4 10.1,43.9 10.6,42.9 12.2,41.8 13.8,41.2 15.2,40.1 16,39.3 15.7,38 16.5,38.4 17.1,39.1 16.6,39.7 17,40.5 18.4,39.9 18.3,40.4 16.5,41.3 16,41.9 15,42 14,42.8 13.4,43.7 12.4,44.3 12.3,45.4 13.7,45.7 13.6,45 14.5,45.2 15,44.4 16.5,43.4 18.5,42.4 19.5,41.7 19.4,40.4 20.5,39.3 21.2,38.3 21.4,37.2 22.5,36.5 23.1,37 23.7,37.9 24,37.7 23.2,38.7 22.9,39.4 22.8,40.4 24,40.3 24.3,40.8 26.2,40.8 28.9,41 28.2,42.2 28.6,43.8 29.8,45.2 31,46.6 33,46 33.5,44.6 35,45 38,47 39,47 38,44.5 41,42 60,41`),
    L('26.2,40.2 29,40.7 31.5,41.2 35,42 41,41.2 60,41 60,12 -12,12 -12,28 -10,30 -6.5,34 -5.8,35.8 -3,35.2 0,35.8 3,36.8 7,37 10,37.3 11,36.8 10.2,35 11,33.3 15,32.4 19,30.5 20,32.5 23,32.7 29,31 33,31 34.6,31.6 35.6,33.6 36,36.4 33,36.1 30.6,36.8 28.2,36.7 27.3,37.5 26.5,38.6 26.8,39.4'),
    L('-5.6,50.1 -3.5,50.3 -1.2,50.7 1.3,51.2 0.8,51.6 1.7,52.6 0.3,53 -0.2,54 -1.5,55 -2.2,56 -2.2,57.6 -4,57.7 -3.2,58.6 -5,58.5 -5.8,57.3 -5.2,56 -4.8,55 -3.2,54.9 -3,53.7 -4.5,53.2 -4.2,52.5 -5.1,51.8 -3.2,51.4 -4.3,51.2'),
    L('-6.2,52.2 -9.8,51.6 -9.8,53.3 -9.9,54.2 -8.3,55.1 -6.2,55.2 -5.6,54.4 -6.1,53.3'), L('12.5,38 15.6,38.2 15.1,36.7 13,37.4'), L('8.3,41 9.6,41 9.7,39.3 8.5,39'), L('8.7,42.5 9.4,43 9.5,42 9,41.5'),
    L('23.6,35.5 26.2,35.2 24.8,34.9'), L('2.4,39.6 3.3,39.9 3,39.3'), L('11.1,55.7 12.5,56 12.4,55.2 11.4,55.1'), L('32.3,35 34.4,35.6 33.5,34.7'),
  ],
  green: [L('-9.8,41.4 -6,42 -3,42.5 0,42.5 3,43.8 7,45 10,46 14,46 18,45 24,45 30,48 44,52 60,60 60,72 26,70.6 18,68.5 11,63.6 6,61.5 7,58.6 12,59.6 14,56 17,60 24,61 30,59 22,56 16,54 9,53.2 4.6,51.6 1.6,50 -4,48.3 -1,46 -1,43.8'), L('-5,50.4 1,51.3 1.2,52.6 -1.8,55 -2.6,57.4 -4.6,58.2 -4.6,55 -2.8,54 -4,52 -3,51.6'), L('-6.6,52.4 -9.4,52 -9.2,54 -6.4,54.9')],
}
const RIVERS = ['8.6,47.4 7.6,48.4 8.3,50 6.8,51.3 4.6,51.9', '8.6,48.1 11.8,48.9 16.2,48.5 18.9,47.7 19,45.4 22.4,44.6 27,44 29.6,45.1', '4,45.6 2.8,47.8 -0.6,47.4 -2.2,47.2', '7,46.3 4.9,45.8 4.8,43.5', '-3.2,40.4 -6,39.9 -9,38.9', '-3.8,42.8 -1,41.7 0.7,40.8', '19.2,50 21.2,51.4 18.8,53 18.8,54.3', '14.6,50.4 12.6,52 9.6,53.6', '7.4,45 10.4,45 12.3,45'].map(L)
/** An open line, softened. */
const flow = pts => { const p = pts.map(([a, b]) => bend(a, b)); return `M${p[0].map(f).join(' ')}` + p.slice(1).map((q, i) => { const a = p[i - 1] ?? p[i], b = p[i], e = p[i + 2] ?? q; return `C${f(b[0] + (q[0] - a[0]) / 5)} ${f(b[1] + (q[1] - a[1]) / 5)} ${f(q[0] - (e[0] - b[0]) / 5)} ${f(q[1] - (e[1] - b[1]) / 5)} ${f(q[0])} ${f(q[1])}` }).join('') }
/** A closed line through these points, with every corner softened. */
const smooth = pts => { const p = pts.map(([a, b]) => bend(a, b)), n = p.length, c = i => p[(i + n) % n]; return `M${c(0).map(f).join(' ')}` + p.map((_, i) => { const [a, b, d, e] = [c(i - 1), c(i), c(i + 1), c(i + 2)]; return `C${f(b[0] + (d[0] - a[0]) / 7)} ${f(b[1] + (d[1] - a[1]) / 7)} ${f(d[0] - (e[0] - b[0]) / 7)} ${f(d[1] - (e[1] - b[1]) / 7)} ${f(d[0])} ${f(d[1])}` }).join('') + 'Z' }

/** Undoes the tilt, so that a drawing stands upright where it is put. */
const stand = (lon, lat, body, k = 1) => { const [x, y] = bend(lon, lat); return `<g transform="translate(${f(x)} ${f(y)}) matrix(.5 -.5 1 1 0 0) scale(${k})">${body}</g>` }
const peak = (x, w, h) => `<path d="M${x - w} 0L${x} ${-h}L${x} ${w * 0.32}Z" fill="#B99A78"/><path d="M${x} ${-h}L${x + w} 0L${x} ${w * 0.32}Z" fill="#8D7565"/><path d="M${x - w * 0.36} ${-h * 0.64}L${x} ${-h}V${-h * 0.5}l${-w * 0.14} ${-h * 0.08}z" fill="${SNOW}"/><path d="M${x} ${-h}L${x + w * 0.36} ${-h * 0.64}l${-w * 0.2} ${h * 0.02}L${x} ${-h * 0.5}Z" fill="#D9D5D2"/>`
const range = (...p) => p.map(a => peak(...a)).join('')
const fir = (x, y, h = 24) => `<ellipse cx="${x + 5}" cy="${y}" rx="9" ry="3.6" fill="${INK}" opacity=".16"/><path d="M${x} ${y - h}L${x - h * 0.34} ${y - 2}Q${x} ${y + 4} ${x} ${y + 2}Z" fill="#6F9A6A"/><path d="M${x} ${y - h}L${x + h * 0.34} ${y - 2}Q${x} ${y + 4} ${x} ${y + 2}Z" fill="#4F7A5C"/>`
const wood = (...p) => p.map(a => fir(...a)).join('')
const boat = c => `<path d="M-26 6q26 7 52 0" stroke="${WHITE}" stroke-width="2.4" fill="none" opacity=".55" stroke-linecap="round"/><path d="M-19-4H19L12 5H-11Z" fill="${INK}"/><path d="M1-7V-42L21-9Z" fill="${WHITE}"/><path d="M-2-7V-36L-16-9Z" fill="${c}"/>`
const ferry = `<path d="M-46 9q46 10 92 0" stroke="${WHITE}" stroke-width="2.6" fill="none" opacity=".55" stroke-linecap="round"/><path d="M-40-7H42L33 8H-32Z" fill="${INK}"/><path d="M-39-7H41L39-3H-37Z" fill="${ROOF}"/><path d="M-28-20H24L30-7H-28Z" fill="${WHITE}"/><path d="M-18-29H10V-20H-18Z" fill="${STONE}"/><path d="M-8-41H3V-29H-8Z" fill="${ROOF}"/><path d="M-22-15H22" stroke="${SEA}" stroke-width="3.6" stroke-dasharray="5 4"/>`
const whale = `<path d="M-34 4C-32-20 8-26 26-4C32-8 32-18 44-18C42-6 38 0 28 4Z" fill="#9CC4D6"/><circle cx="-20" cy="-4" r="2" fill="${INK}"/><path d="M-14-24c-2-8-9-10-12-8M-14-24c2-8 9-10 12-8" stroke="${WHITE}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-44 5q38 8 84 0" stroke="${WHITE}" stroke-width="2.4" fill="none" opacity=".55" stroke-linecap="round"/>`
const mill = `<ellipse cx="6" cy="2" rx="17" ry="6" fill="${INK}" opacity=".16"/><path d="M-9 2L-6-30H0V5Z" fill="${WHITE}"/><path d="M0 5V-30H6L9 2Z" fill="#D8CDB8"/><path d="M-8-30L0-41L8-30Z" fill="${ROOF}"/><path d="M0-31L-19-45M0-31L15-49M0-31L18-16M0-31L-15-13" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
const vines = Array.from({ length: 4 }, (_, i) => `<path d="M${-20 + i * 12} ${-8 + i * 5}l-20 11" stroke="#7E9A55" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 7"/>`).join('')

/** The map: [svg, at, size] for the look's `ground`. */
export function map() {
  const x0 = -750, y0 = -1720, w = 2900, h = 2560, z = 13
  const all = COASTS.land.map(smooth), one = all.join('')
  const rose = (() => { const [x, y] = bend(-15.5, 47.5); return `<g transform="translate(${f(x)} ${f(y)})" opacity=".8"><circle r="74" fill="none" stroke="${WHITE}" stroke-width="2.5"/><circle r="64" fill="none" stroke="${WHITE}" stroke-width="1.2" stroke-dasharray="2 8"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0-94L13-13L0 0Z" fill="${WHITE}"/><path transform="rotate(${a})" d="M0-94L-13-13L0 0Z" fill="${a ? '#8FB9CF' : ROOF}"/>`).join('')}</g>` })()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}"><defs><clipPath id="c"><rect x="${x0}" y="${y0}" width="${w}" height="${h}"/></clipPath><clipPath id="l"><path d="${one}"/></clipPath></defs>
<g clip-path="url(#c)">${rose}
<g transform="translate(${z} ${z})" fill="none" stroke-linejoin="round"><path d="${one}" stroke="#4C8BB2" stroke-width="64" opacity=".5"/><path d="${one}" stroke="#7DB1CC" stroke-width="30" opacity=".6"/><path d="${one}" stroke="${WHITE}" stroke-width="6" opacity=".7"/></g>
${Array.from({ length: 7 }, (_, i) => `<path d="${one}" transform="translate(${z - i * 2} ${z - i * 2})" fill="${i < 3 ? mix(CLIFF, INK, 0.2) : CLIFF}"/>`).join('')}
<path d="${one}" fill="${LAND}"/><g clip-path="url(#l)">${COASTS.green.map(g => `<path d="${smooth(g)}" fill="${GREEN}"/>`).join('')}<path d="${RIVERS.map(flow).join('')}" fill="none" stroke="#6FAAC8" stroke-width="6" stroke-linecap="round"/></g><path d="${one}" fill="none" stroke="${WHITE}" stroke-width="3" opacity=".55"/></g>
${stand(18, 63.6, range([0, 26, 46]))}${stand(8.2, 61.4, range([-26, 24, 38], [6, 30, 56]))}${stand(9.6, 59.7, wood([0, 0], [16, 6, 20], [-14, 6, 18]))}${stand(15.4, 58.2, wood([0, 0], [14, 7], [-12, 8, 18]))}
${stand(-4.9, 43, range([-34, 24, 32], [30, 26, 34], [-2, 30, 46]))}${stand(8.6, 46.9, range([-44, 28, 44], [44, 30, 46], [0, 38, 70], [22, 24, 32]))}${stand(24.5, 46.6, range([-26, 26, 36], [24, 28, 42], [0, 32, 52]))}${stand(20.6, 42.6, range([-18, 22, 30], [12, 26, 40]))}
${stand(-5.4, 40.4, mill, 1.15)}${stand(-3.4, 38.4, vines)}${stand(-6.5, 42.2, wood([0, 0, 20], [14, 5, 18]))}${stand(-0.6, 45.6, vines)}${stand(3.4, 46.4, wood([0, 0], [16, 5, 20], [-15, 5, 20]))}${stand(-1.4, 52.4, wood([0, 0, 22], [15, 6, 18], [-13, 7, 18]))}${stand(-4.3, 57.2, range([0, 24, 30]))}${stand(20.5, 52.4, wood([0, 0], [16, 6], [-14, 7, 20], [30, 0, 20]))}${stand(27, 55, wood([0, 0], [16, 6], [-14, 7, 20]))}${stand(21, 47.4, vines)}${stand(9.6, 50.6, wood([0, 0], [16, 6], [-14, 7, 20], [2, 11, 22]))}${stand(11.6, 47.7, wood([0, 0, 20], [14, 6, 18]))}${stand(13.4, 42.9, wood([0, 0, 18], [12, 6, 16]))}${stand(22.4, 49.6, wood([0, 0], [15, 7, 20]))}${stand(16.4, 51.6, wood([0, 0, 22], [14, 7, 18]))}${stand(-6.4, 37.9, wood([0, 0, 18], [12, 6, 16]))}${stand(-2.2, 39.8, vines)}${stand(2.4, 35.2, wood([0, 0, 18]))}
${stand(-11.6, 42.4, boat(ROOF), 1.2)}${stand(-9, 46.6, whale, 1.2)}${stand(6.6, 41.4, boat('#F2B544'), 1.1)}${stand(18.9, 36.3, ferry, 1.1)}${stand(2.4, 55.6, boat('#F2B544'), 1.1)}${stand(18.8, 56.3, boat(ROOF))}
</svg>`
  return { svg, at: { col: x0 / CELL[0], row: y0 / CELL[1] }, size: { cols: w / CELL[0], rows: h / CELL[1] } }
}
