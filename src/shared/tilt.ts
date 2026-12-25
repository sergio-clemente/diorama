import { COL, rounded, type Point, type Site } from './layout'
import type { Board } from './types'

/** Steps as solid blocks on a floor seen at an angle. */
export const isBlocks = (b: Pick<Board, 'look'>): boolean => b.look.node === 'block'
/** A block's top, on the flat grid. */
export const BLOCK = { w: 164, d: 112 }
/** The tilt as a style: what `lay` does. */
export const MATRIX = 'matrix(1, .5, -1, .5, 0, 0)'
/** How high the blocks of a page are: one title that takes two lines makes them all higher. */
export const LONG = 16
export const highOf = (b: Pick<Board, 'nodes' | 'look'>): number => (b.nodes.some(n => n.title.length > LONG - (b.look.corner > 20 ? 1 : 0)) ? 62 : 43)

/** How far a line keeps from the block before it, and from the one behind it. Together with the rest they fill the gap between two columns. */
const AFTER = 57, BEFORE = COL - BLOCK.w - AFTER, IN = 13
interface Sides { x0: number; x1: number; y0: number; y1: number }
const sides = (s: Site): Sides => (s.dot ? { x0: s.x, x1: s.x, y0: s.y, y1: s.y } : s.room ?? { x0: s.x - BLOCK.w / 2, x1: s.x + BLOCK.w / 2, y0: s.y - BLOCK.d / 2, y1: s.y + BLOCK.d / 2 })

/**
 * A line from the top of one block to the top of another, like a plank laid between them. It runs along the grid, never over
 * a title (those are on the front) and never under another block. Several ways are tried; the shortest that is clear wins.
 */
export function plank(from: Site, to: Site, others: Site[], high: number): { d: string; points: Point[]; hits: number } {
  const a = sides(from), b = sides(to), f = { x: from.x, y: from.y }, t = { x: to.x, y: to.y }
  const right = a.x1 + AFTER, left = a.x0 - BEFORE, near = b.x0 - BEFORE, far = b.x1 + AFTER, behind = b.y0 - 40
  const ways: Point[][] = []
  const out = { r: { x: a.x1, y: f.y }, l: { x: a.x0, y: f.y }, u: { x: f.x, y: a.y0 } }, into = { l: { x: b.x0, y: t.y }, r: { x: b.x1, y: t.y }, u: { x: t.x, y: b.y0 } }
  const lanes = [behind, a.y0 - 40, ...others.map(s => sides(s).y0 - 40)]
  if (b.x0 > a.x1) {
    if (Math.abs(f.y - t.y) < 2) ways.push([out.r, into.l])
    ways.push([out.r, { x: right, y: f.y }, { x: right, y: t.y }, into.l], [out.r, { x: near, y: f.y }, { x: near, y: t.y }, into.l])
    if (!to.dot && t.y > f.y) ways.push([out.r, { x: t.x, y: f.y }, into.u])
    if (!from.dot && t.y < f.y) ways.push([out.u, { x: f.x, y: t.y }, into.l])
    for (const y of lanes) {
      ways.push([out.r, { x: right, y: f.y }, { x: right, y }, { x: near, y }, { x: near, y: t.y }, into.l])
      if (!to.dot && y < b.y0) ways.push([out.r, { x: right, y: f.y }, { x: right, y }, { x: t.x, y }, into.u])
    }
  } else if (a.x0 > b.x1) {
    if (Math.abs(f.y - t.y) < 2) ways.push([out.l, into.r])
    ways.push([out.l, { x: left, y: f.y }, { x: left, y: t.y }, into.r], [out.l, { x: far, y: f.y }, { x: far, y: t.y }, into.r])
    if (!to.dot && t.y > f.y) ways.push([out.l, { x: t.x, y: f.y }, into.u])
    if (!from.dot && t.y < f.y) ways.push([out.u, { x: f.x, y: t.y }, into.r])
    for (const y of lanes) {
      ways.push([out.l, { x: left, y: f.y }, { x: left, y }, { x: far, y }, { x: far, y: t.y }, into.r])
      if (!to.dot && y < b.y0) ways.push([out.l, { x: left, y: f.y }, { x: left, y }, { x: t.x, y }, into.u])
    }
  }
  // One above the other, or nearly: around the side.
  if (!ways.length) {
    const r = Math.max(a.x1, b.x1) + AFTER, l = Math.min(a.x0, b.x0) - BEFORE
    ways.push([out.r, { x: r, y: f.y }, { x: r, y: t.y }, into.r], [out.l, { x: l, y: f.y }, { x: l, y: t.y }, into.l])
    if (!to.dot && t.y > f.y) ways.push([out.r, { x: r, y: f.y }, { x: r, y: behind }, { x: t.x, y: behind }, into.u])
  }
  const walls = others.map(s => ({ s: sides(s), room: !!s.room })), faces = [...others.filter(s => !s.room), from, to].filter(s => !s.dot).map(sides)
  let best: { points: Point[]; hits: number; cost: number } | undefined
  for (const raw of ways) {
    const points = raw.filter((p, i) => !i || Math.hypot(p.x - raw[i - 1]!.x, p.y - raw[i - 1]!.y) > 0.5)
    let hits = 0, length = 0
    const met = new Set<number>()
    points.slice(1).forEach((q, i) => {
      const p = points[i]!, n = Math.hypot(q.x - p.x, q.y - p.y), steps = Math.ceil(n / 7)
      length += n
      for (let k = 0; k <= steps; k++) {
        const x = p.x + ((q.x - p.x) * k) / steps, y = p.y + ((q.y - p.y) * k) / steps
        walls.forEach(({ s }, w) => { if (x > s.x0 - 8 && x < s.x1 + 8 && y > s.y0 - 8 && y < s.y1 + 8) met.add(w) })
        // The front of a block hangs down over what lies before it.
        faces.forEach((s, w) => { const h = y - s.y1; if (h > 3 && h < high - 3 && x > s.x0 + h - 3 && x < s.x1 + h - 4) met.add(1000 + w) })
      }
    })
    hits = met.size
    const cost = hits * 10_000 + length + points.length * 60
    if (!best || cost < best.cost) best = { points, hits, cost }
  }
  const { points, hits } = best!, z = points.at(-1)!, y = points.at(-2)!, n = Math.hypot(z.x - y.x, z.y - y.y) || 1
  // It ends a little way onto the top, where its point is seen whole.
  if (!to.dot) points[points.length - 1] = { x: z.x + ((z.x - y.x) / n) * IN, y: z.y + ((z.y - y.y) / n) * IN }
  return { d: rounded(points, 22), points, hits }
}

/** Where the words of a line go: along its longest straight piece, if they fit there. The side of the block it leaves takes the first bit. */
export function sayOn([first, ...rest]: Point[], words: string, high: number): { x: number; y: number; turn: number; room: number } | undefined {
  const points = [rest[0]!.x > first!.x + high ? { x: first!.x + high, y: first!.y } : first!, ...rest]
  let best: { a: Point; b: Point; n: number } | undefined
  points.slice(1).forEach((b, i) => { const a = points[i]!, n = Math.hypot(b.x - a.x, b.y - a.y) - (i === points.length - 2 ? IN + 12 : 0); if (!best || n > best.n + 1) best = { a, b, n } })
  if (!best || words.length * 7.2 > best.n) return undefined
  const { a, b, n } = best, l = Math.hypot(b.x - a.x, b.y - a.y), k = n / 2 / l
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, turn: Math.abs(b.y - a.y) > Math.abs(b.x - a.x) ? -90 : 0, room: n }
}
