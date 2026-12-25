import { layoutNodes } from './layout'
import type { Board, BoardNode, Moment, NodeState } from './types'

const KEEP = 3000
/** What a change did to the steps, to tell it later. */
export function momentsBetween(a: Board | undefined, b: Board, now: number): Moment[] {
  if (a === b) return []
  const was = new Map(a?.nodes.map(n => [n.id, n])), out: Moment[] = []
  for (const n of b.nodes) {
    const o = was.get(n.id)
    if (!o) out.push({ at: now, node: n.id, kind: 'added', state: n.state })
    else if (o !== n) {
      if (o.state !== n.state) out.push({ at: now, node: n.id, kind: 'state', was: o.state, state: n.state })
      if (n.scene && n.scene !== o.scene) out.push({ at: now, node: n.id, kind: 'scene' })
      if ((n.results?.length ?? 0) > (o.results?.length ?? 0)) out.push({ at: now, node: n.id, kind: 'result' })
    }
  }
  return out
}
export function remembering(a: Board | undefined, b: Board, now: number): Board {
  const more = momentsBetween(a, b, now)
  return more.length ? { ...b, history: [...(b.history ?? []), ...more].slice(-KEEP) } : b
}

/** How a step stood at a moment, or undefined when it was not there yet. */
function stateAt(n: BoardNode, own: Moment[], t: number): NodeState | undefined {
  const added = own.find(m => m.kind === 'added')
  if (added && t < added.at) return undefined
  const told = own.filter(m => m.state), last = told.findLast(m => m.at <= t)
  if (last) return last.state
  // Before anything was written down, the step's own times say what they can.
  const later = told[0]?.was ?? n.state
  if (n.startedAt !== undefined && t < n.startedAt) return 'planned'
  if (n.endedAt !== undefined && t < n.endedAt) return n.startedAt === undefined ? 'planned' : 'working'
  return later
}
const ownOf = (b: Board) => { const m = new Map<string, Moment[]>(); for (const x of b.history ?? []) m.set(x.node, [...(m.get(x.node) ?? []), x]); return m }

/** The board as it was. Every step stays in its place, so the map does not jump about. */
export function boardAt(b: Board, t: number): Board {
  const own = ownOf(b), cells = layoutNodes(b)
  const nodes = b.nodes.flatMap(n => {
    const state = stateAt(n, own.get(n.id) ?? [], t)
    if (!state) return []
    const { now: _now, progress: _progress, ...rest } = n
    return [{ ...rest, state, at: cells.get(n.id)! }]
  })
  const ids = new Set(nodes.map(n => n.id))
  return { ...b, nodes, edges: b.edges.filter(e => ids.has(e.from) && ids.has(e.to)), agents: [], live: false, busy: false }
}

/** The moments worth stopping at, oldest first: what happened within two seconds is one. */
export interface Beat { at: number; what: { node: string; kind: Moment['kind']; state?: NodeState | undefined }[] }
export function beatsOf(b: Board, since = 0): Beat[] {
  const ids = new Set(b.nodes.map(n => n.id)), own = ownOf(b), all: Moment[] = (b.history ?? []).filter(m => ids.has(m.node))
  for (const n of b.nodes) {
    const first = own.get(n.id)?.[0]?.at ?? Infinity
    if (n.startedAt !== undefined && n.startedAt < first - 2000) all.push({ at: n.startedAt, node: n.id, kind: 'state', state: 'working' })
    if (n.endedAt !== undefined && n.endedAt < first - 2000) all.push({ at: n.endedAt, node: n.id, kind: 'state', state: n.state })
  }
  const out: Beat[] = []
  for (const m of all.filter(x => x.at > since).sort((x, y) => x.at - y.at)) {
    const last = out.at(-1), what = { node: m.node, kind: m.kind, state: m.state }
    if (last && m.at - last.at < 2000) { last.what = [...last.what.filter(w => w.node !== m.node || w.kind !== m.kind), what]; last.at = m.at }
    else out.push({ at: m.at, what: [what] })
  }
  return out
}

export interface News { node: BoardNode; kind: 'state' | 'added' | 'scene' | 'result' }
const RANK: NodeState[] = ['waiting', 'failed', 'blocked', 'done', 'working', 'skipped', 'planned']
/** What is different from how the person last saw it: one line for each step, what needs them first. */
export function newsSince(b: Board, since: number): News[] {
  const own = ownOf(b)
  const out = b.nodes.flatMap<News>(node => {
    const all = own.get(node.id) ?? [], fresh = all.filter(m => m.at > since)
    if (!fresh.length) return []
    const before = stateAt(node, all, since)
    if (before === undefined) return [{ node, kind: 'added' }]
    if (before !== node.state) return [{ node, kind: 'state' }]
    const other = fresh.findLast(m => m.kind === 'scene' || m.kind === 'result')
    return other ? [{ node, kind: other.kind as 'scene' | 'result' }] : []
  })
  return out.sort((x, y) => RANK.indexOf(x.node.state) - RANK.indexOf(y.node.state))
}
