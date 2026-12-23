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

/** Places every node: by its track (row) and how far along the work it comes (column), unless the agent placed it. */
export function layoutNodes(board: Pick<Board, 'nodes' | 'edges' | 'tracks'>): Map<string, Cell> {
  const rank = ranks(board.nodes.map(n => n.id), board.edges)
  const rowOf = new Map(board.tracks.map((t, i) => [t.id, i]))
  const cells = new Map<string, Cell>()
  const fixed = new Set<string>()
  board.nodes.forEach((n: BoardNode) => {
    if (n.at) fixed.add(n.id)
    cells.set(n.id, n.at ?? { col: rank.get(n.id) ?? 0, row: rowOf.get(n.track ?? '') ?? 0 })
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

export const curve = (a: Point, b: Point): string => {
  const dx = Math.max(60, Math.abs(b.x - a.x) * 0.5)
  return `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`
}

/** How far above a step's middle its pin sits. */
/** Round numbers along a line of time, at most ten: whole steps of 1, 2 or 5, or hours that divide a day. */
export function scale(min: number, max: number, clock?: boolean): number[] {
  const span = Math.max(1, max - min)
  const steps = clock ? [1, 2, 3, 6, 12, 24] : [1, 2, 5].flatMap(k => [k, k * 10, k * 100, k * 1000, k * 1e4]).sort((a, b) => a - b)
  const step = steps.find(s => span / s <= 9) ?? Math.ceil(span / 9)
  const first = Math.ceil(min / step)
  return Array.from({ length: Math.floor(max / step) - first + 1 }, (_, i) => (first + i) * step)
}
export const PIN = 62
/** A thread from pin to pin. It drops in the gap between columns, so it never crosses the words on a card. */
export function thread(a: Point, b: Point, col = COL): string {
  const [x1, y1, x2, y2] = [a.x, a.y - PIN, b.x, b.y - PIN]
  if (x2 - x1 < col * 0.5) { const m = (y1 + y2) / 2; return `M${x1} ${y1} C${x1 + 116} ${m} ${x2 + 116} ${m} ${x2} ${y2}` }
  if (Math.abs(y2 - y1) < 4) return `M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + 16} ${x2} ${y2}`
  const x = x1 + col, first = `M${x1} ${y1} C${x1 + col * 0.72} ${y1 + 4} ${x - col * 0.72} ${y2 + 4} ${Math.min(x, x2)} ${y2}`
  return x2 > x + 4 ? `${first} Q${(x + x2) / 2} ${y2 + 12} ${x2} ${y2}` : first
}
/** A footpath: never quite straight, and always the same for the same two places. */
export function trail(a: Point, b: Point): string {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, y = 24
  const side = Math.round(a.x + a.y * 3 + b.x * 7 + b.y) % 2 ? 1 : -1, o = Math.min(44, len * 0.14) * side
  const [nx, ny] = [-dy / len, dx / len]
  const p = (t: number, k: number) => `${(a.x + dx * t + nx * o * k).toFixed(1)} ${(a.y + y + dy * t + ny * o * k).toFixed(1)}`
  return `M${p(0, 0)} C${p(0.3, 1.5)} ${p(0.66, -1.1)} ${p(1, 0)}`
}

/** Pairs of name plates that would touch. */
export function overlaps(cells: Map<string, Cell>, w = PLATE + 8, h = 118): [string, string][] {
  const all = [...cells]
  const out: [string, string][] = []
  all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => {
    if (Math.abs(p.col - q.col) * COL < w && Math.abs(p.row - q.row) * ROW < h) out.push([a, b])
  }))
  return out
}
