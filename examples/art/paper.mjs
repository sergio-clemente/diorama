/** Things folded from paper, seen at the angle of the blocks: two across for one down. Points are { x to the right, y toward the viewer, z up }, from the middle of a block. */
export const INK = '#1D2B33', WHITE = '#FFFDF8', RED = '#E4583E', GOLD = '#F3B23C', BLUE = '#6FB3D6', WOOD = '#D8A878'
const mix = (a, b, k) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`
export const at = (x, y, z = 0) => [69 + x - y, 72 + (x + y) / 2 - z]
const line = points => points.map((p, i) => `${i ? 'L' : 'M'}${at(...p).map(n => +n.toFixed(1)).join(' ')}`).join('')
/** A flat piece through these points. */
export const sheet = (points, color, w = 1.6) => `<path d="${line(points)}Z" fill="${color}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`
export const fold = (points, color = INK, w = 1.6, more = '') => `<path d="${line(points)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
/** A box: its near corner is at x + w, y + d. Light comes from the left, so the right side is the darkest. */
export const box = (x, y, z, w, d, h, color) => sheet([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], mix(color, WHITE, 0.42)) + sheet([[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x, y + d, z]], color) + sheet([[x + w, y + d, z + h], [x + w, y, z + h], [x + w, y, z], [x + w, y + d, z]], mix(color, INK, 0.24))
/** On the front (left) side of a box, and on its right side. */
export const front = (y, x0, x1, z0, z1, color, w) => sheet([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], color, w)
export const right = (x, y0, y1, z0, z1, color, w) => sheet([[x, y1, z1], [x, y0, z1], [x, y0, z0], [x, y1, z0]], color, w)
export const tube = (x, y, z, r, h, color) => { const [cx, cy] = at(x, y, z), a = r * 1.414, b = a / 2; return `<path d="M${cx - a} ${cy - h}V${cy}A${a} ${b} 0 0 0 ${cx + a} ${cy}V${cy - h}Z" fill="${color}" stroke="${INK}" stroke-width="1.6"/><path d="M${cx + a * 0.35} ${cy - h + b * 0.9}V${cy + b * 0.93}A${a} ${b} 0 0 0 ${cx + a} ${cy}V${cy - h}Z" fill="${mix(color, INK, 0.24)}"/><path d="M${cx - a} ${cy - h}V${cy}A${a} ${b} 0 0 0 ${cx + a} ${cy}V${cy - h}" fill="none" stroke="${INK}" stroke-width="1.6"/><ellipse cx="${cx}" cy="${cy - h}" rx="${a}" ry="${b}" fill="${mix(color, WHITE, 0.42)}" stroke="${INK}" stroke-width="1.6"/>` }
/** A photo standing up: hills under a sun. */
export const photo = (x, y, z, w, h, sky = BLUE, hill = RED) => front(y, x, x + w, z, z + h, WHITE) + front(y, x + 3, x + w - 3, z + 6, z + h - 3, sky, 0.9)
  + sheet([[x + 3, y, z + 6], [x + 3, y, z + h * 0.42], [x + w * 0.36, y, z + h * 0.68], [x + w * 0.58, y, z + h * 0.42], [x + w * 0.74, y, z + h * 0.56], [x + w - 3, y, z + h * 0.36], [x + w - 3, y, z + 6]], hill, 0.9) + (([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${w * 0.09}" fill="${GOLD}"/>`)(at(x + w * 0.74, y, z + h * 0.76))
/** A photo lying down. */
export const print = (x, y, z, w, d, sky = BLUE, hill = RED) => sheet([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], WHITE, 1.3) + sheet([[x + 2.5, y + 2.5, z], [x + w - 2.5, y + 2.5, z], [x + w - 2.5, y + d - 2.5, z], [x + 2.5, y + d - 2.5, z]], sky, 0.7) + sheet([[x + 2.5, y + d - 2.5, z], [x + w * 0.42, y + d * 0.4, z], [x + w - 2.5, y + d - 2.5, z]], hill, 0.7)
export const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -20 138 120">${body}</svg>`
