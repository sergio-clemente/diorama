import { SMALL, groupsOf, layoutNodes } from './layout'
import { loopOf, roundOf } from './loops'
import type { Board, BoardNode, Journey, Note, Stop } from './types'

/** One journey, cut out as a board of its own: only its steps, lines, tracks and stops. */
export interface Page { id: string; title?: string | undefined; board: Board }

/**
 * The journeys of a board whose agent named none: each large group of steps that no line joins to the others. Loose steps go
 * with the group they are drawn nearest to, or the first. A board that stands on a drawing is one place, so it is never taken apart.
 */
function found(b: Board): Map<string, string> {
  const all = groupsOf(b), big = all.filter(g => g.length >= SMALL)
  if (b.look.ground || big.length < 2) return new Map(b.nodes.map(n => [n.id, 'journey-1']))
  const cells = layoutNodes(b)
  const far = (a: string, c: string) => { const [p, q] = [cells.get(a)!, cells.get(c)!]; return Math.hypot(p.col - q.col, p.row - q.row) }
  const placed = new Set(b.nodes.filter(n => n.at).map(n => n.id))
  const home = (g: string[]) => !g.some(id => placed.has(id)) ? 0 : big.map((h, i) => ({ i, d: Math.min(...g.flatMap(a => h.map(c => far(a, c)))) })).sort((x, y) => x.d - y.d)[0]!.i
  return new Map(all.flatMap(g => { const i = big.includes(g) ? big.indexOf(g) : home(g); return g.map(id => [id, `journey-${i + 1}`] as [string, string]) }))
}

/** Which journey each step is on. */
function homes(b: Board): { journeys: Journey[]; of: Map<string, string> } {
  if (b.journeys?.length) {
    const known = new Set(b.journeys.map(j => j.id))
    return { journeys: b.journeys, of: new Map(b.nodes.map(n => [n.id, n.journey && known.has(n.journey) ? n.journey : b.journeys![0]!.id])) }
  }
  const of = found(b)
  return { journeys: [...new Set(of.values())].sort((a, c) => Number(a.slice(8)) - Number(c.slice(8))).map(id => ({ id })), of }
}

/**
 * Settles the journey of every step after a change. A step follows the steps it is joined to, so naming the journey of one is
 * enough. Steps that were there before the first journey was named keep one of their own. Returns the steps nobody placed.
 */
export function settleJourneys(b: Board, before: Board): { board: Board; lost: string[] } {
  if (!b.journeys?.length) return { board: b, lost: [] }
  let journeys = b.journeys
  const known = new Set(journeys.map(j => j.id)), of = new Map(b.nodes.flatMap(n => (n.journey && known.has(n.journey) ? [[n.id, n.journey] as [string, string]] : [])))
  const follow = (may: (id: string) => boolean) => {
    for (let moved = true; moved;) {
      moved = false
      for (const e of b.edges) for (const [x, y] of [[e.from, e.to], [e.to, e.from]] as const) if (of.has(x) && !of.has(y) && may(x) && may(y)) { of.set(y, of.get(x)!); moved = true }
    }
  }
  if (!before.journeys?.length) {
    const old = found(before)
    // A line from the old work to a new journey does not carry the old work over.
    follow(id => old.has(id))
    // A loose step goes along with the steps it was shown with.
    const went = new Map([...of].flatMap(([id, j]) => (old.has(id) ? [[old.get(id)!, j] as const] : [])))
    for (const n of b.nodes) { const j = went.get(old.get(n.id) ?? ''); if (j && !of.has(n.id)) of.set(n.id, j) }
    const left = b.nodes.filter(n => !of.has(n.id) && old.has(n.id))
    left.forEach(n => of.set(n.id, old.get(n.id)!))
    journeys = [...[...new Set(left.map(n => old.get(n.id)!))].filter(id => !known.has(id)).sort().map(id => ({ id })), ...journeys]
  }
  follow(() => true)
  const lost = b.nodes.filter(n => !of.has(n.id)).map(n => n.id), last = journeys.at(-1)!.id
  return { board: { ...b, journeys, nodes: b.nodes.map(n => { const journey = of.get(n.id) ?? last; return n.journey === journey ? n : { ...n, journey } }) }, lost }
}

/** The journey each stop belongs to: the one it names, or that of what it shows, or that of the stop beside it. */
export function stopsBy(b: Board, story: Stop[] = b.story): string[] {
  const { journeys, of } = homes(b)
  const inside = new Map(b.nodes.flatMap(n => (n.scene ? [[n.scene, of.get(n.id)!] as [string, string]] : [])))
  const ring = (id?: string) => b.loops?.find(l => l.id === id)?.steps[0]
  const sure = story.map(s => (s.journey && journeys.some(j => j.id === s.journey) ? s.journey : undefined) ?? of.get(s.node ?? ring(s.loop) ?? '') ?? of.get(s.frame?.[0] ?? '') ?? inside.get(s.scene ?? ''))
  return sure.map((j, i) => j ?? sure.slice(i).find(Boolean) ?? sure.slice(0, i).findLast(Boolean) ?? journeys[0]?.id ?? '')
}

/** The board, one page for each journey. A board with a single journey is its own only page. */
export function pagesOf(b: Board): Page[] {
  const { journeys, of } = homes(b)
  if (journeys.length < 2) return [{ id: journeys[0]?.id ?? 'journey-1', title: journeys[0]?.title, board: journeys[0]?.ground ? { ...b, look: { ...b.look, ground: journeys[0].ground } } : b }]
  const stops = stopsBy(b)
  return journeys.map((j, i) => {
    const nodes = b.nodes.filter(n => of.get(n.id) === j.id), ids = new Set(nodes.map(n => n.id)), used = new Set(nodes.map(n => n.track))
    const { ground, ...look } = b.look, land = j.ground ?? (i === 0 ? ground : undefined)
    return {
      id: j.id, title: j.title,
      board: { ...b, look: land ? { ...look, ground: land } : look, nodes, ...(b.loops ? { loops: b.loops.filter(l => l.steps.some(s => ids.has(s))) } : {}), edges: b.edges.filter(e => ids.has(e.from) && ids.has(e.to)), tracks: b.tracks.filter(t => used.has(t.id)), story: b.story.filter((_, k) => stops[k] === j.id) },
    }
  })
}

/** The steps in the order to tell them: along one strand to where it meets another, then along that one. */
export function walk(b: Board, first: (a: string, c: string) => number): BoardNode[] {
  const wait = new Map(b.nodes.map(n => [n.id, new Set(b.edges.filter(e => e.to === n.id && e.from !== n.id).map(e => e.from))])), byId = new Map(b.nodes.map(n => [n.id, n]))
  const out: BoardNode[] = [], next: string[] = []
  while (wait.size) {
    // The latest step's own followers come first; with none, the next beginning; in a loop, whatever is left.
    const ready = [...wait].filter(([, s]) => !s.size).map(([id]) => id).sort(first)
    const id = next.findLast(x => ready.includes(x)) ?? ready[0] ?? [...wait.keys()].sort(first)[0]!
    out.push(byId.get(id)!); wait.delete(id)
    for (const s of wait.values()) s.delete(id)
    next.push(...b.edges.filter(e => e.from === id && wait.has(e.to)).map(e => e.to).sort(first).reverse())
  }
  return out
}

/** What a journey is about at this moment: it waits for the person, someone works on it, it is done, or none of these. */
export function stateOf(nodes: BoardNode[]): 'waiting' | 'working' | 'done' | 'planned' {
  if (nodes.some(n => n.state === 'waiting')) return 'waiting'
  if (nodes.some(n => n.state === 'working')) return 'working'
  return nodes.length > 0 && nodes.every(n => n.state === 'done' || n.state === 'skipped') ? 'done' : 'planned'
}

/** The agent's talk. A journey the agent hardly wrote about is told step by step, with what there is of it. */
export function storyOf(b: Board, many: boolean): Stop[] {
  if (b.story.length >= (many ? Math.min(3, b.nodes.length) : 1)) return b.story
  const at = layoutNodes(b), from = (x: string, y: string) => at.get(x)!.col - at.get(y)!.col || at.get(x)!.row - at.get(y)!.row
  const told = new Set<string>()
  return walk(b, from).flatMap<Stop>(n => {
    const l = loopOf(b, n.id), own = { id: n.id, title: n.title, node: n.id, ...(n.text ? { say: n.text } : {}), ...b.story.find(s => s.node === n.id), ...(b.tracks.some(t => t.id === n.track) ? { chapter: b.tracks.find(t => t.id === n.track)!.title } : {}) }
    // A loop is told once, as a whole, before its steps.
    if (!l || told.has(l.id) || l.steps.length < 2) return [own]
    told.add(l.id)
    return [{ id: `loop-${l.id}`, title: l.title ?? `${l.word ?? 'Round'} ${roundOf(l)}`, loop: l.id, ...(own.chapter ? { chapter: own.chapter } : {}) }, own]
  })
}
/** The notes beside a stop: about the parts its scene lights up, or about its step. */
export function notesAt(b: Board, on: { scene?: string | undefined; step?: number | undefined; node?: string | undefined; loop?: string | undefined; picked?: string | undefined }): Note[] {
  const scene = on.scene ? b.scenes[on.scene] : undefined
  const about = on.node ?? on.loop
  if (!scene) return about ? b.notes.filter(n => n.on === about).slice(-3) : []
  const step = scene.steps?.[on.step ?? 0], part = (n: Note) => n.on.slice(scene.id.length + 1)
  return b.notes.filter(n => n.on.startsWith(`${scene.id}:`) && (!scene.steps?.length || step?.focus?.includes(part(n)) || on.picked === part(n))).slice(0, 3)
}
