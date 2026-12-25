import type { Board, BoardNode, MapScene, ScenePart } from './types'

/** Grid and geometry. One column is wide enough for a name plate and a clear gap where lines may change lanes. */
export const COL = 244
export const ROW = 176
export const PLATE = 176
export interface Point { x: number; y: number }
type Cell = { col: number; row: number }

function ranks(ids: string[], edges: { from: string; to: string }[]): Map<string, number> {
  const rank = new Map(ids.map(id => [id, 0]))
  // Longest path, bounded so a loop in the data cannot run away.
  for (let pass = 0; pass < ids.length; pass++) {
    let moved = false
    for (const e of edges) {
      const [a, b] = [rank.get(e.from), rank.get(e.to)]
      if (a === undefined || b === undefined || e.from === e.to) continue
      if (b < a + 1 && a + 1 < ids.length) { rank.set(e.to, a + 1); moved = true }
    }
    if (!moved) break
  }
  return rank
}

function settle(cells: Map<string, Cell>, fixed: Set<string>): void {
  const taken = new Map<string, string>()
  const key = (c: Cell) => `${Math.round(c.col * 2)}:${Math.round(c.row * 2)}`
  for (const id of fixed) taken.set(key(cells.get(id)!), id)
  for (const [id, cell] of cells) {
    if (fixed.has(id)) continue
    for (let i = 0; i < 40; i++) {
      const step = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
      const next = { col: cell.col, row: cell.row + step }
      if (!taken.has(key(next))) { cells.set(id, next); taken.set(key(next), id); break }
    }
  }
}

/** Steps joined by lines, in the order they were added. */
export function groupsOf(b: Pick<Board, 'nodes' | 'edges'>): string[][] {
  const next = new Map<string, string[]>(b.nodes.map(n => [n.id, []]))
  for (const e of b.edges) { next.get(e.from)?.push(e.to); next.get(e.to)?.push(e.from) }
  const seen = new Set<string>()
  return b.nodes.flatMap(n => {
    if (seen.has(n.id)) return []
    const group = [n.id]
    seen.add(n.id)
    for (let i = 0; i < group.length; i++) for (const x of next.get(group[i]!)!) if (!seen.has(x)) { seen.add(x); group.push(x) }
    return [group]
  })
}
/** Fewer steps than this, joined to nothing else, are loose steps and no journey. */
export const SMALL = 4
/** Loose steps nobody gave a place: they stand together under the journey, not among its steps. */
export function looseOf(b: Pick<Board, 'nodes' | 'edges'>): Set<string> {
  const placed = new Set(b.nodes.filter(n => n.at).map(n => n.id)), all = groupsOf(b)
  return all.some(g => g.length >= SMALL) ? new Set(all.filter(g => g.length < SMALL && !g.some(id => placed.has(id))).flat()) : new Set()
}

/** Places every node: by its track (row) and how far along the work it comes (column), unless the agent placed it. */
export function layoutNodes(board: Pick<Board, 'nodes' | 'edges' | 'tracks'> & { look?: Board['look'] }): Map<string, Cell> {
  const loose = looseOf(board)
  if (loose.size) {
    const cells = layoutNodes({ ...board, nodes: board.nodes.filter(n => !loose.has(n.id)) })
    const all = [...cells.values()], left = Math.floor(Math.min(...all.map(c => c.col))), wide = Math.max(5, Math.ceil(Math.max(...all.map(c => c.col))) - left + 1), land = board.look?.ground
    const top = Math.max(Math.ceil(Math.max(...all.map(c => c.row))), land ? Math.ceil(land.at.row + land.size.rows) - 1 : -Infinity) + 1.5
    const order = groupsOf({ nodes: board.nodes.filter(n => loose.has(n.id)), edges: board.edges }).flatMap(g => { const r = ranks(g, board.edges); return g.sort((a, b) => r.get(a)! - r.get(b)!) })
    order.forEach((id, i) => cells.set(id, { col: left + (i % wide), row: top + Math.floor(i / wide) }))
    return cells
  }
  const rank = ranks(board.nodes.map(n => n.id), board.edges)
  const rowOf = new Map(board.tracks.map((t, i) => [t.id, i]))
  const cells = new Map<string, Cell>()
  const fixed = new Set<string>()
  // When most steps are placed by hand, and begin far down, the others join them there.
  const rows = board.nodes.flatMap(n => (n.at ? [n.at.row] : [])), top = rows.length > board.nodes.length / 2 ? Math.floor(Math.min(...rows)) : 0
  board.nodes.forEach((n: BoardNode) => {
    if (n.at) fixed.add(n.id)
    cells.set(n.id, n.at ?? { col: rank.get(n.id) ?? 0, row: top + (rowOf.get(n.track ?? '') ?? 0) })
  })
  settle(cells, fixed)
  return cells
}

export function layoutParts(scene: Pick<MapScene, 'parts' | 'links'>): Map<string, Cell> {
  const rank = ranks(scene.parts.map(p => p.id), scene.links)
  const seen = new Map<number, number>()
  const cells = new Map<string, Cell>()
  const fixed = new Set<string>()
  const size = new Map<number, number>()
  for (const p of scene.parts) if (!p.at) size.set(rank.get(p.id)!, (size.get(rank.get(p.id)!) ?? 0) + 1)
  scene.parts.forEach((p: ScenePart) => {
    if (p.at) { fixed.add(p.id); cells.set(p.id, p.at); return }
    const col = rank.get(p.id) ?? 0
    const i = seen.get(col) ?? 0
    seen.set(col, i + 1)
    cells.set(p.id, { col, row: i - ((size.get(col) ?? 1) - 1) / 2 })
  })
  settle(cells, fixed)
  return cells
}

/** A path through corners, each rounded. */
export function rounded(points: Point[], radius: number): string {
  const p = points.filter((q, i) => i === 0 || q.x !== points[i - 1]!.x || q.y !== points[i - 1]!.y)
  if (p.length < 2) return ''
  let d = `M${p[0]!.x} ${p[0]!.y}`
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!]
    const [l1, l2] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)]
    const r = Math.min(radius, l1 / 2, l2 / 2)
    d += ` L${(b.x + ((a.x - b.x) / l1) * r).toFixed(1)} ${(b.y + ((a.y - b.y) / l1) * r).toFixed(1)}`
    d += ` Q${b.x} ${b.y} ${(b.x + ((c.x - b.x) / l2) * r).toFixed(1)} ${(b.y + ((c.y - b.y) / l2) * r).toFixed(1)}`
  }
  const z = p[p.length - 1]!
  return `${d} L${z.x} ${z.y}`
}

/** A line between two stations. It changes lanes only in the gap between columns, where no name plate stands. */
export function route(from: Point, to: Point, others: Point[], col = COL): string {
  if (from.y === to.y && to.x > from.x) return `M${from.x} ${from.y} L${to.x} ${to.y}`
  if (to.x <= from.x) {
    const y = Math.max(from.y, to.y) + ROW * 0.62
    return rounded([from, { x: from.x + col * 0.42, y: from.y }, { x: from.x + col * 0.42, y }, { x: to.x - col * 0.42, y }, { x: to.x - col * 0.42, y: to.y }, to], 26)
  }
  const [near, far] = [PLATE / 2 + 12, col - PLATE / 2 - 12]
  const early = [from, { x: from.x + near, y: from.y }, { x: from.x + far, y: to.y }, to]
  const late = [from, { x: to.x - far, y: from.y }, { x: to.x - near, y: to.y }, to]
  const hits = (y: number, a: number, b: number) => others.filter(o => Math.abs(o.y - y) < 30 && o.x > a + 20 && o.x < b - 20).length
  return rounded(hits(to.y, from.x + far, to.x) <= hits(from.y, from.x, to.x - far) ? early : late, 30)
}

/** Round numbers along a line of time, at most ten: whole steps of 1, 2 or 5, or hours that divide a day. */
export function scale(min: number, max: number, clock?: boolean): number[] {
  const span = Math.max(1, max - min)
  const steps = clock ? [1, 2, 3, 6, 12, 24] : [1, 2, 5].flatMap(k => [k, k * 10, k * 100, k * 1000, k * 1e4]).sort((a, b) => a - b)
  const step = steps.find(s => span / s <= 9) ?? Math.ceil(span / 9)
  const first = Math.ceil(min / step)
  return Array.from({ length: Math.floor(max / step) - first + 1 }, (_, i) => (first + i) * step)
}
/** How far above a step's middle its pin sits. */
export const PIN = 62
/** A thread from pin to pin. It drops in the gap between columns, so it never crosses the words on a card. */
export function thread(a: Point, b: Point, col = COL): string {
  const [x1, y1, x2, y2] = [a.x, a.y - PIN, b.x, b.y - PIN]
  if (x2 - x1 < col * 0.5) { const m = (y1 + y2) / 2; return `M${x1} ${y1} C${x1 + 116} ${m} ${x2 + 116} ${m} ${x2} ${y2}` }
  if (Math.abs(y2 - y1) < 4) return `M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + 16} ${x2} ${y2}`
  const x = x1 + col, first = `M${x1} ${y1} C${x1 + col * 0.72} ${y1 + 4} ${x - col * 0.72} ${y2 + 4} ${Math.min(x, x2)} ${y2}`
  return x2 > x + 4 ? `${first} Q${(x + x2) / 2} ${y2 + 12} ${x2} ${y2}` : first
}
/** A step as an obstacle: its middle, whether it has a drawing, how much its mark takes, and how many lines its title has. */
export interface Site extends Point { picture?: boolean; big?: boolean; lines?: number }
interface Rect { x0: number; y0: number; x1: number; y1: number }
/** Where the mark or drawing stands, and the title sign under it. */
export function boxesOf(s: Site): { mark: Rect; plate: Rect } {
  const r = s.big ? 38 : 30, top = s.picture ? 34 : s.big ? 37 : 30
  return {
    mark: s.picture ? { x0: s.x - 69, y0: s.y - 70, x1: s.x + 69, y1: s.y + 30 } : { x0: s.x - r, y0: s.y - r, x1: s.x + r, y1: s.y + r },
    plate: { x0: s.x - PLATE / 2, y0: s.y + top, x1: s.x + PLATE / 2, y1: s.y + top + 38 + 21 * (s.lines ?? 2) },
  }
}
/** Rows stand further apart when the steps have drawings, so a title never touches the drawing under it. A ground keeps the plain grid it was drawn for. */
export const rowOf = (b: { nodes: { picture?: string | undefined }[]; look: { ground?: unknown } }): number => (!b.look.ground && b.nodes.some(n => n.picture) ? 216 : ROW)

type Piece = [Point, Point, Point, Point]
const between = (p: Point, q: Point, t: number): Point => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
const straight = (p: Point, q: Point): Piece => [p, between(p, q, 1 / 3), between(p, q, 2 / 3), q]
/** Leaves and arrives level, and changes height on the way. */
const ess = (p: Point, q: Point, k = 0.9): Piece => [p, { x: p.x + (q.x - p.x) * k, y: p.y }, { x: q.x - (q.x - p.x) * k, y: q.y }, q]
const at = ([p, q, r, s]: Piece, t: number): Point => {
  const u = 1 - t, [a, b, c, d] = [u * u * u, 3 * t * u * u, 3 * t * t * u, t * t * t]
  return { x: a * p.x + b * q.x + c * r.x + d * s.x, y: a * p.y + b * q.y + c * r.y + d * s.y }
}
/** A walked line is never quite straight, and always the same for the same two places. */
function sway(piece: Piece, seed: number): Piece {
  const [p, q, r, s] = piece, len = Math.hypot(s.x - p.x, s.y - p.y) || 1, o = Math.min(26, len * 0.09) * (Math.round(seed) % 2 ? 1 : -1)
  const n = { x: (-(s.y - p.y) / len) * o, y: ((s.x - p.x) / len) * o }
  return [p, { x: q.x + n.x, y: q.y + n.y }, { x: r.x - n.x, y: r.y - n.y }, s]
}

/** How many titles and marks a line runs through; its own two ends count for their titles only. */
function crossed(pieces: Piece[], from: Site, to: Site, others: Site[], half: number): number {
  const walls = [...[from, to].map(s => boxesOf(s).plate), ...others.flatMap(s => Object.values(boxesOf(s)) as Rect[])]
  const points = pieces.flatMap(p => Array.from({ length: 25 }, (_, i) => at(p, i / 24)))
  return walls.filter(w => points.some(p => p.x > w.x0 - half && p.x < w.x1 + half && p.y > w.y0 - half && p.y < w.y1 + half)).length
}

/**
 * A line or footpath between two steps that stays clear of every title and drawing. It leaves at the side of the mark, above
 * the title, and changes height only where nothing stands. Several ways are tried; the shortest that is clear wins.
 */
export function way(from: Site, to: Site, others: Site[], kind: 'curve' | 'trail' | 'rails'): { d: string; hits: number } {
  // Beside a drawing the line runs at its feet; a plain mark covers the line's end itself.
  const port = (s: Site, side: 1 | -1): Point => (s.picture ? { x: s.x + side * 70, y: s.y + 12 } : { x: s.x + side * (s.big ? 30 : 20), y: s.y })
  const clear = PLATE / 2 + 12, seed = from.x + from.y * 3 + to.x * 7 + to.y, half = kind === 'curve' ? 4 : 8
  const tries: Piece[][] = []
  const dir: 1 | -1 = to.x >= from.x ? 1 : -1
  const p = port(from, dir), q = port(to, dir === 1 ? -1 : 1), run = (q.x - p.x) * dir
  if (run > 24) {
    const free = kind === 'trail' ? sway(ess(p, q, 0.5), seed) : ess(p, q, 0.5)
    tries.push([free], [ess(p, q, 0.72)], [ess(p, q)])
    // The gaps beside each of the two steps, where no title stands.
    const gap = Math.min(COL - 2 * clear, Math.max(24, Math.abs(to.x - from.x) - 2 * clear))
    const a1 = from.x + dir * clear, a2 = a1 + dir * gap, b2 = to.x - dir * clear, b1 = b2 - dir * gap
    const via = (y: number): Piece[] => [straight(p, { x: a1, y: p.y }), ess({ x: a1, y: p.y }, { x: a2, y }), straight({ x: a2, y }, { x: b1, y }), ess({ x: b1, y }, { x: b2, y: q.y }), straight({ x: b2, y: q.y }, q)]
    tries.push([straight(p, { x: a1, y: p.y }), ess({ x: a1, y: p.y }, { x: a2, y: q.y }), straight({ x: a2, y: q.y }, q)], [straight(p, { x: b1, y: p.y }), ess({ x: b1, y: p.y }, { x: b2, y: q.y }), straight({ x: b2, y: q.y }, q)])
    if ((b1 - a2) * dir > 0) for (const s of others) if ((s.x - from.x) * dir > 60 && (to.x - s.x) * dir > 60) { const { mark, plate } = boxesOf(s); tries.push(via(mark.y0 - 16), via(plate.y1 + 16)) }
  }
  // One above the other: around the side, or straight down when there is room between title and drawing.
  for (const side of [1, -1] as const) {
    const [r, s] = [port(from, side), port(to, side)], out = (side === 1 ? Math.max(r.x, s.x) : Math.min(r.x, s.x)) + side * 86
    tries.push([[r, { x: out, y: r.y }, { x: out, y: s.y }, s]])
    // A plain mark is narrow: first level past the title, then around.
    const x = (side === 1 ? Math.max(from.x, to.x) : Math.min(from.x, to.x)) + side * clear, turn = x + side * 44
    tries.push([straight(r, { x, y: r.y }), [{ x, y: r.y }, { x: turn, y: r.y }, { x: turn, y: s.y }, { x, y: s.y }], straight({ x, y: s.y }, s)])
  }
  const [up, low] = from.y < to.y ? [from, to] : [to, from], head = boxesOf(low).mark.y0 - 4, foot = boxesOf(up).plate.y1 + 8
  if (head - foot > 30) { const down: Piece = [{ x: up.x, y: foot }, { x: up.x, y: foot + (head - foot) * 0.6 }, { x: low.x, y: head - (head - foot) * 0.6 }, { x: low.x, y: head }]; tries.push([up === from ? down : (down.reverse() as Piece)]) }
  const length = (t: Piece[]) => t.reduce((n, z) => n + Math.hypot(z[3].x - z[0].x, z[3].y - z[0].y) + Math.abs(z[1].x - z[0].x) * 0.1, 0)
  let best: { pieces: Piece[]; hits: number; cost: number } | undefined
  for (const pieces of tries) {
    const hits = crossed(pieces, from, to, others, half), cost = hits * 10_000 + length(pieces) + pieces.length * 6
    if (!best || cost < best.cost) best = { pieces, hits, cost }
  }
  const xy = (v: Point) => `${v.x.toFixed(1)} ${v.y.toFixed(1)}`
  return { d: `M${xy(best!.pieces[0]![0])}${best!.pieces.filter(z => Math.hypot(z[3].x - z[0].x, z[3].y - z[0].y) > 0.5).map(z => ` C${xy(z[1])} ${xy(z[2])} ${xy(z[3])}`).join('')}`, hits: best!.hits }
}

/** Pairs of name plates that would touch. */
export function overlaps(cells: Map<string, Cell>, w = PLATE + 8, h = 118, row = ROW): [string, string][] {
  const all = [...cells]
  const out: [string, string][] = []
  all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => {
    if (Math.abs(p.col - q.col) * COL < w && Math.abs(p.row - q.row) * row < h) out.push([a, b])
  }))
  return out
}
