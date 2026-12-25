import type { Board, BoardNode, Loop, NodeState, Round } from './types'

const ENDED: readonly NodeState[] = ['done', 'failed', 'skipped']
export const loopOf = (b: Pick<Board, 'loops'>, node: string | undefined): Loop | undefined => b.loops?.find(l => node !== undefined && l.steps.includes(node))
/** The round it is in, or the last one when the loop has ended. */
export const roundOf = (l: Loop): number => (l.past.at(-1)?.n ?? 0) + (l.done ? 0 : 1)
/** It keeps running and has no end to work towards. */
export const isEndless = (l: Loop): boolean => !!l.every && !l.until && !l.times && !l.last
const stepsOf = (b: Pick<Board, 'nodes'>, l: Loop): BoardNode[] => l.steps.flatMap(id => b.nodes.find(n => n.id === id) ?? [])
/** Whether its first round has begun. */
export const isBegun = (b: Pick<Board, 'nodes'>, l: Loop): boolean => !!l.done || l.past.length > 0 || stepsOf(b, l).some(n => n.state !== 'planned')
/** The step the round has come to: the last one that is under way or behind, or -1. */
export const reached = (b: Pick<Board, 'nodes'>, l: Loop): number => l.done ? l.steps.length - 1 : l.steps.findLastIndex(id => { const s = b.nodes.find(n => n.id === id)?.state; return !!s && s !== 'planned' && s !== 'skipped' })

const part = (n: BoardNode): number => (n.state === 'done' ? 1 : n.state === 'working' ? Math.min(0.95, n.progress ?? 0) : 0)
/**
 * What there is to do. A loop counts as one thing, however often it goes round: done when it has met its goal. One that never
 * ends is told apart, as it would keep the work from ever being finished.
 */
export function countOf(b: Pick<Board, 'nodes' | 'loops'>): { done: number; all: number; going: number; share: number } {
  const alone = b.nodes.filter(n => n.state !== 'skipped' && n.type !== 'finding' && !loopOf(b, n.id))
  const loops = (b.loops ?? []).filter(l => l.done || stepsOf(b, l).some(n => n.state !== 'skipped')), ending = loops.filter(l => !isEndless(l) || l.done)
  const all = alone.length + ending.length
  // How many rounds a goal takes nobody knows, so nothing is claimed before it is met.
  const share = ending.reduce((s, l) => s + (l.done ? 1 : l.times && !l.until ? Math.min(0.97, (l.past.length + stepsOf(b, l).reduce((x, n) => x + part(n), 0) / l.steps.length) / l.times) : 0), 0)
  return { done: alone.filter(n => n.state === 'done').length + ending.filter(l => l.done).length, all, going: loops.length - ending.length, share: all ? (alone.reduce((s, n) => s + part(n), 0) + share) / all : 0 }
}

/** A moment as the agent writes it: "2027-01-15", or with a time. Without a zone it is this computer's own time. */
export function readTime(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v > 1e11) return v
  if (typeof v !== 'string') return undefined
  const s = v.trim(), at = new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00` : s.replace(/^(\d{4}-\d\d-\d\d) /, '$1T')).getTime()
  return Number.isFinite(at) ? at : undefined
}
/** Whether only the day was given. */
export const isDay = (at: number): boolean => { const d = new Date(at); return d.getHours() === 0 && d.getMinutes() === 0 }
const GAP = /^(\d{1,3})\s*(min|h|d|w|mo)$/
export const isGap = (v: unknown): v is string => typeof v === 'string' && GAP.test(v) && parseInt(v) > 0
/** One gap later, by the clock on the wall: "1d" is the same time tomorrow, also when the clocks change. */
export function later(at: number, gap: string): number {
  const m = GAP.exec(gap)!, n = Number(m[1]), d = new Date(at)
  if (m[2] === 'min') d.setTime(at + n * 60_000)
  else if (m[2] === 'h') d.setTime(at + n * 3_600_000)
  else if (m[2] === 'mo') d.setMonth(d.getMonth() + n)
  else d.setDate(d.getDate() + n * (m[2] === 'w' ? 7 : 1))
  return d.getTime()
}
/** The coming runs up to a moment: the next one, and those its rhythm gives. */
export function comingOf(l: Loop, until: number, most = 60): number[] {
  if (l.done || l.next === undefined) return []
  const out: number[] = []
  for (let at = l.next; at <= Math.min(until, l.last ?? Infinity) && out.length < most; at = later(at, l.gap)) { out.push(at); if (!l.gap) break }
  return out
}
/** It was expected, and nothing has been heard of it. */
export const isSilent = (b: Pick<Board, 'nodes'>, l: Loop, now: number): boolean => !l.done && l.next !== undefined && now > (isDay(l.next) ? l.next + 86_400_000 : l.next + 10 * 60_000) && stepsOf(b, l).every(n => n.state === 'planned')

/** What the agent says about a round that ended. */
export interface RoundWords { score?: string | undefined; result?: string | undefined; why?: string | undefined; ok?: boolean | undefined; done?: boolean | undefined; at?: number | undefined; next?: number | undefined }
/** Closes the round under way. Unless that was the last, its steps go back to the start, and the round is kept with how it went. */
export function endRound(b: Board, id: string, w: RoundWords, now: number): Board {
  const l = b.loops!.find(x => x.id === id)!, steps = stepsOf(b, l), n = roundOf(l), from = Math.min(...steps.map(s => s.startedAt ?? Infinity))
  const done = w.done === true || (!!l.times && !l.until && n >= l.times)
  let next = w.next
  if (next === undefined && l.next !== undefined && l.gap) { next = l.next; for (let i = 0; next <= now && i < 100_000; i++) next = later(next, l.gap) }
  const over = done || (!!l.last && next !== undefined && next > l.last), ok = w.ok ?? (over || l.every ? true : undefined)
  const round: Round = {
    n, at: w.at ?? now, ...(from < Infinity ? { from } : {}), ...(w.score ? { score: w.score } : {}), ...(w.result ? { result: w.result } : {}), ...(w.why ? { why: w.why } : {}), ...(ok === undefined ? {} : { ok }),
    steps: Object.fromEntries(steps.map(s => [s.id, { state: s.state, ...(s.startedAt !== undefined ? { from: s.startedAt } : {}), ...(s.endedAt !== undefined ? { to: s.endedAt } : {}) }])),
  }
  const { next: _next, ...rest } = l
  const loop: Loop = { ...rest, past: [...l.past, round].slice(-200), ...(over ? { done: true } : next !== undefined ? { next } : {}) }
  const nodes = b.nodes.map(s => {
    if (!l.steps.includes(s.id)) return s
    // What the last round did not need is left out, not left open.
    if (over) return s.state === 'planned' ? { ...s, state: 'skipped' as const, saidAt: now } : s
    const { startedAt: _a, endedAt: _z, now: _n, progress: _p, ...fresh } = s
    return { ...fresh, state: 'planned' as const, saidAt: now, ...(s.items ? { items: s.items.map(({ done: _d, ...i }) => i) } : {}) }
  })
  return { ...b, nodes, loops: b.loops!.map(x => (x.id === id ? loop : x)), updatedAt: now }
}
export const hasEnded = (n: BoardNode): boolean => ENDED.includes(n.state)

/** Steps that lead back to themselves without a loop to say so. */
export function circles(b: Pick<Board, 'nodes' | 'edges' | 'loops'>): string[] {
  const key = (id: string) => { const l = loopOf(b, id); return l ? `loop ${l.id}` : id }
  let edges = b.edges.map(e => [key(e.from), key(e.to)] as const).filter(([x, y]) => x !== y)
  for (let n = -1; n !== edges.length;) { n = edges.length; edges = edges.filter(([x, y]) => edges.some(e => e[1] === x) && edges.some(e => e[0] === y)) }
  const left = new Set(edges.flat())
  return b.nodes.filter(n => left.has(key(n.id))).map(n => n.id)
}

/** The days that have something on them: runs that were, runs to come, and what is due. */
export interface Entry { at: number; kind: 'run' | 'next' | 'due'; title: string; node?: string | undefined; loop?: string | undefined; score?: string | undefined; ok?: boolean | undefined; done?: boolean | undefined; late?: boolean | undefined; first?: boolean | undefined }
export function entriesOf(b: Board, until: number, now: number): Entry[] {
  const name = (l: Loop) => l.title ?? b.nodes.find(n => n.id === l.steps[0])?.title ?? l.id
  const runs = (b.loops ?? []).filter(l => l.every || l.next !== undefined).flatMap<Entry>(l => [
    ...l.past.map(r => ({ at: r.at, kind: 'run' as const, title: name(l), loop: l.id, score: r.score, ok: r.ok })),
    ...comingOf(l, until).map((at, i) => ({ at, kind: 'next' as const, title: name(l), loop: l.id, first: i === 0, late: i === 0 && isSilent(b, l, now) })),
  ])
  const due = b.nodes.filter(n => n.due !== undefined).map<Entry>(n => ({ at: n.due!, kind: 'due', title: n.title, node: n.id, done: hasEnded(n), late: isLate(n, now) }))
  return [...runs, ...due].sort((x, y) => x.at - y.at)
}
export const isLate = (n: BoardNode, now: number): boolean => n.due !== undefined && !hasEnded(n) && now > (isDay(n.due) ? n.due + 86_400_000 : n.due)
export const hasDates = (b: Board): boolean => b.nodes.some(n => n.due !== undefined) || !!b.loops?.some(l => l.every || l.next !== undefined)
