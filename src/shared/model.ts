import { contrast, isHex } from './color'
import { MOST, crowded, layoutParts, layoutPlan, overlaps, ringClashes, rowOf } from './layout'
import { circles, countOf, endRound, hasEnded, isGap, loopOf, readTime, roundOf, type RoundWords } from './loops'
import { pagesOf, settleJourneys, stopsBy } from './journeys'
import {
  FONTS, NODE_TYPES, NOTE_KINDS, PART_KINDS, SCENE_KINDS, STATES,
  type AgentOnBoard, type Board, type BoardNode, type Feedback, type Ground, type Issue, type Journey, type Look, type Loop, type NodeState, type Note, type Result, type RingLook, type Round, type Scene, type Stop, type ViewId,
} from './types'

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {})
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(obj) : [])
const str = (v: unknown, max = 400): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const one = <T extends string>(v: unknown, from: readonly T[], or: T): T => (from.includes(v as T) ? (v as T) : or)
export const slug = (v: unknown): string | undefined => str(v, 60)?.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || undefined
/** A drawing is shown as a picture, so it runs nothing and loads nothing. It only draws with its namespace on. */
const drawing = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string' || v.length > max || !/^\s*<svg[\s>]/.test(v) || !v.includes('</svg>')) return undefined
  return /^\s*<svg[^>]*\sxmlns=/.test(v) ? v.trim() : v.trim().replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
}
export const newId = (p: string): string => `${p}-${Math.random().toString(36).slice(2, 8)}`

export const DEFAULT_LOOK: Look = {
  name: 'Harbour morning',
  palette: { surface: '#FFFFFF', ink: '#17324A', muted: '#52687A', onSky: '#17324A', accent: '#C2452D' },
  type: { display: 'hanken', body: 'hanken' },
  node: 'card', edge: 'curve', traveller: 'dot', corner: 14,
  backdrop: [
    { kind: 'sky', colors: ['#CFE6EE', '#EAF1EC'] },
    { kind: 'hills', color: '#A9CBC9', height: 0.3, seed: 4, depth: 0.12 },
    { kind: 'hills', color: '#86B3B4', height: 0.2, seed: 9, depth: 0.24 },
  ],
}

export function newBoard(title: string, now: number, id = `${slug(title) ?? 'board'}-${now.toString(36).slice(-5)}`): Board {
  return {
    id, title, look: DEFAULT_LOOK, journeys: [], tracks: [], nodes: [], edges: [], notes: [], story: [], scenes: {}, views: [], agents: [], asks: [], feedback: [], log: [],
    live: true, busy: true, createdAt: now, updatedAt: now,
  }
}

export const progressOf = (b: Pick<Board, 'nodes' | 'loops'>): number => countOf(b).share

/** Adds, changes or (with `remove: true`) removes entries by id; an entry keeps every field the change leaves out. */
function merge<T extends { id: string }>(old: T[], changes: Raw[], build: (raw: Raw, was: T | undefined) => T | null): T[] {
  const out = [...old]
  for (const raw of changes) {
    const id = slug(raw.id)
    const i = id ? out.findIndex(x => x.id === id) : -1
    if (raw.remove === true) { if (i >= 0) out.splice(i, 1); continue }
    const made = build({ ...raw, id }, i >= 0 ? out[i] : undefined)
    if (!made) continue
    if (i >= 0) out[i] = made
    else out.push(made)
  }
  return out
}
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T

function stamp(node: BoardNode, was: NodeState | undefined, now: number): BoardNode {
  if (node.state === was) return node
  if (node.state === 'working' && !node.startedAt) node.startedAt = now
  if (['done', 'failed', 'skipped'].includes(node.state)) node.endedAt = now
  else delete node.endedAt
  if (node.state !== 'working') { delete node.now; if (node.state === 'done') delete node.progress }
  return node
}

function ground(raw: unknown, was: Ground | undefined, where: string, issues: Issue[]): Ground | undefined {
  if (raw === null) return undefined
  const g = obj(raw), at = obj(g.at), size = obj(g.size), land = drawing(g.svg, 200_000)
  const [col, row, cols, rows] = [at.col, at.row, size.cols, size.rows].map(num)
  if (land && col !== undefined && row !== undefined && cols !== undefined && rows !== undefined) return { svg: land, at: { col, row }, size: { cols, rows }, ...(typeof g.fade === 'boolean' ? { fade: g.fade } : {}) }
  if (raw) issues.push({ level: 'fix', where, text: 'Write it as { svg: "<svg …>", at: { col, row }, size: { cols, rows } }.' })
  return was
}

function floor(raw: unknown, was: Look['floor'], issues: Issue[]): Look['floor'] {
  if (raw === undefined) return was
  if (raw === null) return undefined
  const f = obj(raw), kinds = ['grid', 'tiles', 'dots', 'waves', 'plain'] as const, pattern = kinds.find(k => k === f.pattern)
  if ((f.pattern !== undefined && !pattern) || [f.color, f.line].some(c => c !== undefined && !isHex(c))) issues.push({ level: 'fix', where: 'look.floor', text: `Write it as { pattern, color, line }: the pattern is one of ${kinds.join(', ')}, the colours are hex.` })
  return clean({ pattern: pattern ?? was?.pattern, color: isHex(f.color) ? f.color : was?.color, line: isHex(f.line) ? f.line : was?.line }) as Look['floor']
}

function look(raw: Raw, was: Look, issues: Issue[]): Look {
  const p = obj(raw.palette), t = obj(raw.type)
  const hex = (k: 'surface' | 'ink' | 'muted' | 'onSky' | 'accent') => {
    if (p[k] === undefined) return was.palette[k]
    if (isHex(p[k])) return p[k] as string
    issues.push({ level: 'fix', where: `look.palette.${k}`, text: 'Use a hex colour such as #26315F.' })
    return was.palette[k]
  }
  const states = Object.fromEntries(Object.entries(obj(p.states)).filter(([k, v]) => STATES.includes(k as NodeState) && isHex(v)))
  const font = (k: 'display' | 'body') => {
    const v = t[k]
    if (v === undefined) return was.type[k]
    if (typeof v === 'string' && v in FONTS) return v as Look['type']['body']
    issues.push({ level: 'fix', where: `look.type.${k}`, text: `Pick one of: ${Object.keys(FONTS).join(', ')}.` })
    return was.type[k]
  }
  const r = obj(raw.ring), colour = (k: 'fill' | 'ink') => (r[k] === undefined ? was.ring?.[k] : isHex(r[k]) ? (r[k] as string) : undefined)
  const pick = <T extends string>(k: keyof RingLook, from: readonly T[]) => (from.includes(r[k] as T) ? (r[k] as T) : undefined)
  const ring: RingLook | undefined = raw.ring === null ? undefined : raw.ring === undefined ? was.ring : clean({
    line: pick('line', ['road', 'rails', 'path', 'thread', 'none'] as const) ?? was.ring?.line, marks: pick('marks', ['arrows', 'footprints', 'none'] as const) ?? was.ring?.marks,
    tags: pick('tags', ['cards', 'stones', 'papers'] as const) ?? was.ring?.tags, gate: pick('gate', ['barrier', 'signal', 'gate', 'none'] as const) ?? was.ring?.gate, fill: colour('fill'), ink: colour('ink'),
  }) as RingLook
  const kinds = ['sky', 'stars', 'sun', 'clouds', 'skyline', 'hills', 'water', 'svg']
  const backdrop = Array.isArray(raw.backdrop) ? (list(raw.backdrop).filter(l => {
    const ok = kinds.includes(l.kind as string) && (l.kind !== 'sky' || (Array.isArray(l.colors) && l.colors.length > 0 && l.colors.every(isHex))) && (l.kind !== 'svg' || !!drawing(l.svg, 200_000))
    if (!ok) issues.push({ level: 'fix', where: 'look.backdrop', text: `A "${String(l.kind)}" layer was left out. Write each as { "kind": "sky", "colors": [...] } with hex colours.` })
    return ok
  }).map(l => (l.kind === 'svg' ? { ...l, svg: drawing(l.svg, 200_000) } : l)).slice(0, 10) as unknown as Look['backdrop']) : was.backdrop
  return clean({
    name: str(raw.name, 60) ?? was.name,
    palette: clean({ surface: hex('surface'), ink: hex('ink'), muted: hex('muted'), onSky: hex('onSky'), accent: hex('accent'), part: isHex(p.part) ? p.part : was.palette.part, states: { ...was.palette.states, ...states } }),
    type: { display: font('display'), body: font('body') },
    node: one(raw.node, ['station', 'card', 'note', 'block'] as const, was.node),
    edge: one(raw.edge, ['transit', 'curve', 'thread', 'trail'] as const, was.edge),
    traveller: one(raw.traveller, ['train', 'dot', 'none'] as const, was.traveller),
    turn: one(raw.turn, ['slide', 'fade', 'zoom', 'none'] as const, was.turn ?? 'slide'),
    tilt: raw.tilt === undefined ? was.tilt : raw.tilt === true || undefined,
    corner: Math.min(28, Math.max(0, num(raw.corner) ?? was.corner)),
    pace: Math.min(3, Math.max(0.5, num(raw.pace) ?? was.pace ?? 1)),
    floor: floor(raw.floor, was.floor, issues),
    backdrop, ring, ground: ground(raw.ground, was.ground, 'look.ground', issues),
  }) as Look
}

/** Contrast and missing pieces that can be judged without drawing. */
export function checkBoard(b: Board): Issue[] {
  const out: Issue[] = []
  const { surface, ink, muted, onSky } = b.look.palette
  const need = (a: string, c: string, min: number, where: string, what: string) => {
    const r = contrast(a, c)
    if (r < min) out.push({ level: 'fix', where, text: `${what} has contrast ${r.toFixed(1)}:1; it needs ${min}:1.` })
  }
  need(ink, surface, 4.5, 'look.palette.ink', 'Text on panels')
  need(muted, surface, 4.5, 'look.palette.muted', 'Quiet text on panels')
  const sky = b.look.backdrop.find(l => l.kind === 'sky')
  if (sky?.kind === 'sky') for (const c of sky.colors.slice(0, -1)) need(onSky, c, 3, 'look.palette.onSky', `Text on the sky colour ${c}`)
  if (b.look.floor?.color && (b.look.tilt || b.look.node === 'block')) need(onSky, b.look.floor.color, 3, 'look.palette.onSky', 'Words written on the floor')
  if (b.look.ring?.fill) need(b.look.ring.ink ?? ink, b.look.ring.fill, 4.5, 'look.ring.ink', 'Text inside a ring')
  const pages = pagesOf(b)
  for (const { board: p } of pages) if (p.loops?.length) for (const [g, id] of ringClashes(layoutPlan(p).cells, layoutPlan(p).rings, rowOf(p), p.nodes.some(n => n.picture))) out.push({ level: 'fix', where: `loop ${g}, ${id}`, text: 'They stand in the same place. A ring needs about three columns and three rows: move one with `at`, or leave `at` out of both.' })
  const round = circles(b)
  if (round.length) out.push({ level: 'fix', where: round.join(', '), text: `These steps lead back to each other, which a line cannot show. Make them a loop: \`loops: [{ id, title, steps: ${JSON.stringify(round)}, until: "what ends it" }]\`, in the order they come round, without the ones only visited once.` })
  for (const l of b.loops ?? []) {
    if (!l.until && !l.times && !l.every) out.push({ level: 'fix', where: `loop ${l.id}`, text: 'Say what ends it, or how often it runs: `until`, `times` or `every`.' })
    if ((l.until?.length ?? 0) > 34) out.push({ level: 'fix', where: `loop ${l.id}`, text: 'Keep `until` under 34 characters, so it fits inside the ring. The detail goes in a note.' })
  }
  for (const { board: p } of pages) for (const [a, c] of crowded(p, layoutPlan(p).cells)) out.push({ level: 'fix', where: `${a}, ${c}`, text: 'The title of one covers the picture or title of the other. Give one another `at`: a whole column or a whole row away.' })
  for (const n of b.nodes) {
    if (n.title.length > 44) out.push({ level: 'fix', where: n.id, text: 'The title is long for its plate. Keep it under 44 characters and move the rest to `text`.' })
    if (n.scene && !b.scenes[n.scene]) out.push({ level: 'hint', where: n.id, text: `Its scene "${n.scene}" has not arrived yet.` })
  }
  for (const p of pages) if (p.board.nodes.length > 40) out.push({ level: 'hint', where: pages.length > 1 ? `journey ${p.id}` : 'nodes', text: 'More than 40 nodes is hard to read. Fold small steps into `items`, or give work with an end of its own another journey.' })
  if (pages.length > 1) {
    if (!b.journeys?.length) out.push({ level: 'hint', where: 'journeys', text: `These steps form ${pages.length} journeys without a name, each on its own page. Name them: send \`journeys\` as { id, title }, and put \`journey\` on ${pages.map(p => `"${p.board.nodes[0]!.id}"`).join(' and ')}. The steps joined to these follow.` })
    else for (const p of pages) if (!p.title) out.push({ level: 'fix', where: `journey ${p.id}`, text: `It has no name yet. It begins with "${p.board.nodes[0]?.title ?? 'nothing'}". Send \`journeys: [{ id: "${p.id}", title }]\`.` })
    const home = new Map(pages.flatMap(p => p.board.nodes.map(n => [n.id, p.id] as const)))
    for (const e of b.edges) if (home.get(e.from) !== home.get(e.to)) out.push({ level: 'fix', where: `edge ${e.from} to ${e.to}`, text: 'It joins two journeys, so it is not drawn. Remove it, or put both steps on one journey.' })
    if (b.story.length) for (const p of pages) if (p.board.nodes.length >= 3 && !p.board.story.length) out.push({ level: 'hint', where: `journey ${p.id}`, text: 'It has no presentation of its own. Send its `story`; the other journeys keep theirs.' })
  }
  return out
}

export function checkScene(s: Scene): Issue[] {
  const out: Issue[] = []
  if (s.kind === 'map' || s.kind === 'flow') {
    for (const [a, c] of overlaps(layoutParts(s), 190, 120)) out.push({ level: 'fix', where: `${a}, ${c}`, text: 'These parts overlap. Give one another `at`.' })
    if (s.parts.length > 14) out.push({ level: 'hint', where: s.id, text: 'More than 14 parts. Put some inside a part with its own `scene`.' })
  }
  if (!s.steps?.length && !['handmade', 'chart', 'compare', 'tree', 'timeline'].includes(s.kind)) out.push({ level: 'hint', where: s.id, text: 'No `steps`: the scene cannot be played step by step.' })
  for (const [i, step] of (s.steps ?? []).entries()) if ((step.text?.length ?? 0) > 260) out.push({ level: 'hint', where: `${s.id} step ${i + 1}`, text: 'Two sentences at most.' })
  return out
}

/** The main agent's changes to the board: structure, look, story, notes. */
export function applyBoard(b: Board, raw: Raw, now: number): { board: Board; issues: Issue[] } {
  const issues: Issue[] = []
  const next: Board = { ...b, updatedAt: now }
  next.title = (b.held ? undefined : str(raw.title, 90)) ?? b.title
  next.goal = str(raw.goal, 500) ?? b.goal
  if (raw.look !== undefined) next.look = look(obj(raw.look), b.look, issues)
  if (Array.isArray(raw.views)) next.views = raw.views.filter((v): v is ViewId => v === 'timeline' || v === 'agents').slice(0, 2)
  /** What this call is about: new steps and stops without a journey of their own go there. */
  const about = slug(raw.journey), gone = new Set(list(raw.journeys).filter(j => j.remove === true).map(j => slug(j.id)))
  const named = list(raw.journeys)
  next.journeys = merge(b.journeys ?? [], about && ![...(b.journeys ?? []), ...named].some(j => slug(j.id) === about) ? [...named, { id: about }] : named, (r, was) => {
    const id = (r.id as string | undefined) ?? slug(r.title)
    return id ? clean<Journey>({ id, title: (was?.held ? undefined : str(r.title, 40)) ?? was?.title, held: was?.held, ground: ground(r.ground, was?.ground, `journey ${id}`, issues) }) : null
  }).slice(0, 12)
  next.tracks = merge(b.tracks, list(raw.tracks), (r, was) => {
    const id = r.id as string | undefined
    if (!id) return null
    return { id, title: str(r.title, 50) ?? was?.title ?? id, color: isHex(r.color) ? r.color : was?.color ?? next.look.palette.accent }
  })
  next.nodes = merge(b.nodes, list(raw.nodes), (r, was) => {
    const title = (was?.held?.title ? undefined : str(r.title, 90)) ?? was?.title
    const kept = was?.held && [r.title !== undefined && r.title !== was.title && was.held.title && 'name', r.at !== undefined && was.held.at && 'place', r.journey !== undefined && slug(r.journey) !== was.journey && was.held.journey && 'journey'].filter(Boolean)
    if (kept?.length) issues.push({ level: 'hint', where: was!.id, text: `The user chose its ${kept.join(' and ')}, so that stays.` })
    if (!title) { issues.push({ level: 'fix', where: String(r.id ?? 'node'), text: 'A node needs a title.' }); return null }
    const at = obj(r.at), picture = drawing(r.picture, 40_000)
    if (r.picture && !picture) issues.push({ level: 'fix', where: String(r.id ?? title), text: 'A picture is one `<svg …>…</svg>` under 40 KB.' })
    return stamp(clean({
      ...was,
      id: (r.id as string) ?? was?.id ?? slug(title) ?? newId('step'), title,
      type: one(r.type, NODE_TYPES, was?.type ?? 'step'),
      state: one(r.state, STATES, was?.state ?? 'planned'),
      text: str(r.text, 700) ?? was?.text,
      saidAt: now,
      journey: (was?.held?.journey ? undefined : slug(r.journey)) ?? was?.journey ?? (was ? undefined : about),
      track: slug(r.track) ?? was?.track,
      picture: r.picture === null ? undefined : picture ?? was?.picture,
      progress: num(r.progress) !== undefined ? Math.min(1, Math.max(0, num(r.progress)!)) : was?.progress,
      now: str(r.now, 140) ?? was?.now,
      by: str(r.by, 50) ?? was?.by,
      at: !was?.held?.at && num(at.col) !== undefined && num(at.row) !== undefined ? { col: num(at.col)!, row: num(at.row)! } : was?.at,
      items: Array.isArray(r.items) ? r.items.slice(0, 20).flatMap(i => { const text = str(typeof i === 'string' ? i : obj(i).text, 200); return text ? [{ text, ...(obj(i).done === true ? { done: true } : {}) }] : [] }) : was?.items,
      scene: slug(r.scene) ?? was?.scene,
      due: r.due === null ? undefined : readTime(r.due) ?? was?.due,
      rejected: Array.isArray(r.rejected) ? r.rejected.slice(0, 8).flatMap(x => { const t = str(typeof x === 'string' ? x : obj(x).title, 90); return t ? [clean({ title: t, why: str(obj(x).why, 300) })] : [] }) : was?.rejected,
    }), was?.state, now)
  }).filter(n => !n.journey || !gone.has(n.journey)).slice(0, 200)
  const ids = new Set(next.nodes.map(n => n.id))
  next.loops = loops(b.loops ?? [], list(raw.loops), ids, issues)
  if (!next.loops.length) delete next.loops
  next.edges = merge(b.edges, list(raw.edges).map(e => ({ ...e, id: e.id ?? `${slug(e.from)}--${slug(e.to)}` })), (r, was) => {
    const [from, to] = [slug(r.from) ?? was?.from, slug(r.to) ?? was?.to]
    if (!from || !to || !ids.has(from) || !ids.has(to)) { issues.push({ level: 'fix', where: `edge ${String(r.from)} to ${String(r.to)}`, text: 'One end is not a node of this board.' }); return null }
    return clean({ id: r.id as string, from, to, track: slug(r.track) ?? was?.track, label: str(r.label, 40) ?? was?.label })
  }).filter(e => ids.has(e.from) && ids.has(e.to))
  for (const l of next.loops ?? []) {
    // On a ring one step follows the other by itself, and the last leads back to the first.
    const back = (e: Board['edges'][number]) => l.steps.includes(e.from) && l.steps.includes(e.to) && l.steps.indexOf(e.to) <= l.steps.indexOf(e.from)
    next.edges = next.edges.filter(e => !back(e))
    l.steps.slice(1).forEach((to, i) => { const from = l.steps[i]!; if (!next.edges.some(e => e.from === from && e.to === to)) next.edges.push({ id: `${from}--${to}`, from, to }) })
  }
  const settled = settleJourneys(next, b)
  next.journeys = settled.board.journeys ?? []
  next.nodes = settled.board.nodes
  if (next.journeys.length > 1) for (const id of settled.lost) issues.push({ level: 'fix', where: id, text: `Which journey is it on? Send its \`journey\`: ${next.journeys.map(j => j.id).join(', ')}.` })
  next.notes = merge(b.notes, list(raw.notes), (r, was) => {
    const text = str(r.text, 320) ?? was?.text, on = str(r.on, 130) ?? was?.on
    if (!text || !on) return null
    return clean<Note>({ id: (r.id as string) ?? newId('note'), on, kind: one(r.kind, NOTE_KINDS, was?.kind ?? 'explain'), text, more: str(r.more, 1500) ?? was?.more, by: str(r.by, 50) ?? was?.by })
  })
  if (gone.size) next.story = b.story.filter(s => !s.journey || !gone.has(s.journey))
  if (Array.isArray(raw.story)) {
    const told = list(raw.story).slice(0, 40).flatMap<Stop>((s, i) => {
      const title = str(s.title, 90)
      if (!title) return []
      return [clean<Stop>({ id: slug(s.id) ?? `stop-${i + 1}`, journey: slug(s.journey) ?? (slug(s.node) || slug(s.scene) || slug(s.loop) || s.frame ? undefined : about), title, say: str(s.say, 600), chapter: str(s.chapter, 40), node: slug(s.node), scene: slug(s.scene), step: num(s.step), loop: slug(s.loop), frame: Array.isArray(s.frame) ? s.frame.map(slug).filter((x): x is string => !!x) : undefined })]
    })
    next.story = told
    if (told.length && next.journeys.length > 1) {
      // A journey's new presentation replaces its old one, and leaves those of the other journeys alone.
      const of = stopsBy(next, told), was = stopsBy(next, b.story), kept = b.story.filter((_, i) => !of.includes(was[i]!)), taken = new Set(kept.map(s => s.id))
      next.story = [...kept, ...told.map((s, i) => ({ ...s, journey: of[i]!, id: taken.has(s.id) ? `${of[i]}-${s.id}` : s.id }))]
    }
    for (const s of told) if (s.node && !ids.has(s.node)) issues.push({ level: 'fix', where: `story ${s.id}`, text: `There is no node "${s.node}".` })
    for (const s of told) if (s.loop && !next.loops?.some(l => l.id === s.loop)) issues.push({ level: 'fix', where: `story ${s.id}`, text: `There is no loop "${s.loop}".` })
  }
  return { board: next, issues: [...issues, ...checkBoard(next)] }
}

/** Loops, from what the agent sent. Every step is on one ring at most. */
function loops(old: Loop[], changes: Raw[], ids: Set<string>, issues: Issue[]): Loop[] {
  const made = merge<Loop>(old, changes, (r, was) => {
    const id = (r.id as string | undefined) ?? slug(r.title), at = obj(r.at), where = `loop ${id ?? '?'}`
    if (!id) { issues.push({ level: 'fix', where: 'loops', text: 'A loop needs an `id` and its `steps`, in the order they come round.' }); return null }
    const asked = Array.isArray(r.steps) ? [...new Set(r.steps.flatMap(s => slug(s) ?? []))] : was?.steps ?? []
    const lost = asked.filter(s => !ids.has(s)), other = asked.filter(s => ids.has(s) && old.some(l => l.id !== id && l.steps.includes(s) && !changes.some(c => slug(c.id) === l.id)))
    if (lost.length) issues.push({ level: 'fix', where, text: `There is no node ${lost.map(s => `"${s}"`).join(', ')}. Send it in \`nodes\` first, or in the same call.` })
    if (other.length) issues.push({ level: 'fix', where, text: `${other.join(', ')} is on another loop already. A step goes round in one.` })
    const steps = asked.filter(s => !lost.includes(s) && !other.includes(s))
    if (steps.length > MOST) issues.push({ level: 'fix', where, text: `A ring holds ${MOST} steps. Fold small ones into \`items\`.` })
    if (!steps.length) return null
    const time = (k: 'next' | 'last') => {
      if (r[k] === undefined) return was?.[k]
      const t = readTime(r[k])
      if (t === undefined && r[k] !== null) issues.push({ level: 'fix', where, text: `Write \`${k}\` as "2027-01-15" or "2027-01-15T09:00".` })
      return t
    }
    if (r.gap !== undefined && r.gap !== null && !isGap(r.gap)) issues.push({ level: 'fix', where, text: 'Write `gap` as a number and min, h, d, w or mo: "1d", "2w".' })
    const art = drawing(r.art, 80_000)
    if (r.art && !art) issues.push({ level: 'fix', where, text: 'Its `art` is one `<svg …>…</svg>` under 80 KB.' })
    // Rounds from before there was a board.
    const past = was?.past.length || !Array.isArray(r.past) ? was?.past ?? [] : list(r.past).slice(-100).flatMap<Round>((p, i) => { const end = readTime(p.at); return [clean<Round>({ n: i + 1, at: end ?? 0, ...wordsOf(p) } as Round)] })
    return clean<Loop>({
      id, title: str(r.title, 60) ?? was?.title, steps: steps.slice(0, MOST), until: r.until === null ? undefined : str(r.until, 60)?.replace(/^(until|até)\s+/i, '') ?? was?.until,
      times: r.times === null ? undefined : num(r.times) !== undefined ? Math.min(999, Math.max(1, Math.round(num(r.times)!))) : was?.times,
      every: r.every === null ? undefined : str(r.every, 40) ?? was?.every, gap: r.gap === null ? undefined : isGap(r.gap) ? r.gap : was?.gap, next: time('next'), last: time('last'),
      word: str(r.word, 14) ?? was?.word, past, done: was?.done, held: was?.held,
      at: r.at === null ? undefined : !was?.held && num(at.col) !== undefined && num(at.row) !== undefined ? { col: num(at.col)!, row: num(at.row)! } : was?.at,
      art: r.art === null ? undefined : art ?? was?.art, spin: typeof r.spin === 'boolean' ? r.spin : was?.spin,
    } as Loop)
  })
  const taken = new Set<string>()
  return made.map(l => ({ ...l, steps: l.steps.filter(s => ids.has(s) && !taken.has(s) && !!taken.add(s)) })).filter(l => l.steps.length).slice(0, 12)
}
const wordsOf = (r: Raw): RoundWords => clean({ score: str(r.score, 14), result: str(r.result, 160), why: str(r.why, 240), ok: typeof r.ok === 'boolean' ? r.ok : undefined })

export type ResultChange = Result | { id: string; remove: true }
/** What a step produced: the same id replaces what was there. */
export function addResults(b: Board, node: string | undefined, changes: ResultChange[]): Board {
  if (!changes.length) return b
  return { ...b, nodes: b.nodes.map(n => {
    if (n.id !== node) return n
    let results = n.results ?? []
    for (const c of changes) results = 'remove' in c ? results.filter(r => r.id !== c.id) : results.some(r => r.id === c.id) ? results.map(r => (r.id === c.id ? c : r)) : [...results, c]
    return { ...n, results: results.slice(-12) }
  }) }
}

/** Small reports, from the main agent or a worker: state, progress, what happens now, what was found. */
export function applyUpdate(b: Board, updates: Raw[], by: string | undefined, now: number, rounds: Raw[] = []): { board: Board; issues: Issue[] } {
  const issues: Issue[] = []
  let next: Board = { ...b, nodes: [...b.nodes], notes: [...b.notes], log: [...b.log], updatedAt: now }
  /** Loops whose next round began in this very report, before a word about the last. */
  const begun = new Set<string>()
  for (const u of updates.slice(0, 30)) {
    const id = slug(u.node)
    const i = next.nodes.findIndex(n => n.id === id)
    if (i < 0) { issues.push({ level: 'fix', where: String(u.node), text: `No such node. There are: ${b.nodes.map(n => n.id).join(', ')}.` }); continue }
    const loop = loopOf(next, id), state = one(u.state, STATES, next.nodes[i]!.state)
    // The first step begins once more: another round.
    if (loop && !loop.done && loop.steps[0] === id && state === 'working' && hasEnded(next.nodes[i]!)) { next = endRound(next, loop.id, {}, now); begun.add(loop.id) }
    const was = next.nodes[i]!
    const node = stamp(clean({
      ...was, state, saidAt: now,
      progress: num(u.progress) !== undefined ? Math.min(1, Math.max(0, num(u.progress)!)) : was.progress,
      now: str(u.now, 140) ?? was.now, by: str(u.by, 50) ?? was.by ?? by,
      items: Array.isArray(u.done) ? was.items?.map(it => ((u.done as unknown[]).includes(it.text) ? { ...it, done: true } : it)) : was.items,
    }), was.state, now)
    next.nodes[i] = node
    if (state !== was.state) next.log.push(clean({ at: now, text: `${node.title}: ${state}`, node: node.id, by }))
    const note = str(u.note, 320)
    if (note) next.notes.push(clean<Note>({ id: newId('note'), on: node.id, kind: one(u.kind, NOTE_KINDS, 'explain'), text: note, by }))
    const finding = str(u.finding, 90)
    if (finding) next.notes.push(clean<Note>({ id: newId('note'), on: node.id, kind: 'tip', text: finding, by }))
  }
  for (const r of rounds.slice(0, 12)) {
    const id = slug(r.loop), loop = next.loops?.find(l => l.id === id), about = num(r.round), words = wordsOf(r)
    if (!loop) { issues.push({ level: 'fix', where: `loop ${String(r.loop)}`, text: `No such loop. ${next.loops?.length ? `There are: ${next.loops.map(l => l.id).join(', ')}.` : 'Make one with `board` and `loops`.'}` }); continue }
    const change = (f: (l: Loop) => Loop) => { next = { ...next, loops: next.loops!.map(l => (l.id === loop.id ? f(l) : l)) } }
    const later = readTime(r.next)
    if (r.next !== undefined && later === undefined) issues.push({ level: 'fix', where: `loop ${loop.id}`, text: 'Write `next` as "2027-01-15" or "2027-01-15T09:00".' })
    if (about !== undefined || begun.has(loop.id)) {
      // About a round that is over already.
      const n = about ?? loop.past.at(-1)!.n
      if (!loop.past.some(p => p.n === n)) { issues.push({ level: 'fix', where: `loop ${loop.id}`, text: `Round ${n} is not over yet. To end it, leave \`round\` out.` }); continue }
      begun.delete(loop.id)
      change(l => ({ ...l, past: l.past.map(p => (p.n === n ? { ...p, ...(words as Partial<Round>) } : p)), ...(later !== undefined ? { next: later } : {}) }))
      continue
    }
    if (loop.done) { issues.push({ level: 'fix', where: `loop ${loop.id}`, text: 'It has ended. For more rounds, make a new loop.' }); continue }
    const n = roundOf(loop)
    if (r.done !== true && Object.keys(words).length === 0 && later !== undefined) { change(l => ({ ...l, next: later })); continue }
    next = endRound(next, loop.id, { ...words, done: r.done === true, at: readTime(r.at), next: later }, now)
    const after = next.loops!.find(l => l.id === loop.id)!
    next.log = [...next.log, clean({ at: now, text: `${loop.title ?? loop.id}: round ${n} ended${words.score ? `, ${words.score}` : ''}`, node: loop.steps[0], by })]
    if (!words.score && !words.result) issues.push({ level: 'hint', where: `loop ${loop.id}`, text: `Say how round ${n} went: \`rounds: [{ loop: "${loop.id}", round: ${n}, score, result }]\`.` })
    if (!after.done && loop.until && n % 4 === 0) issues.push({ level: 'hint', where: `loop ${loop.id}`, text: `${n} rounds, and the goal is not met. If they no longer bring it closer, ask the user how to go on.` })
  }
  for (const id of begun) { const l = next.loops!.find(x => x.id === id)!; issues.push({ level: 'hint', where: `loop ${id}`, text: `Round ${roundOf(l)} has begun. Say how the last one went: \`rounds: [{ loop: "${id}", round: ${roundOf(l) - 1}, score, result, why }]\`.` }) }
  next = { ...next, log: next.log.slice(-400), notes: next.notes.slice(-200) }
  return { board: next, issues }
}

const steps = (v: unknown): Scene['steps'] => (Array.isArray(v) ? list(v).slice(0, 24).flatMap(s => {
  const title = str(s.title, 90)
  const ids = (x: unknown) => (Array.isArray(x) ? x.map(slug).filter((y): y is string => !!y) : undefined)
  return title ? [clean({ title, text: str(s.text, 500), focus: ids(s.focus), send: ids(s.send) })] : []
}) : undefined)

export function readScene(raw: Raw): { scene: Scene | null; issues: Issue[] } {
  const issues: Issue[] = []
  const bad = (text: string, where = String(raw.id ?? 'scene')) => { issues.push({ level: 'fix', where, text }); return { scene: null, issues } }
  const id = slug(raw.id), title = str(raw.title, 90)
  if (!id || !title) return bad('A scene needs an `id` and a `title`.')
  if (!SCENE_KINDS.includes(raw.kind as Scene['kind'])) return bad(`\`kind\` is one of: ${SCENE_KINDS.join(', ')}.`)
  const base = clean({ id, title, text: str(raw.text, 500), steps: steps(raw.steps) })
  switch (raw.kind as Scene['kind']) {
    case 'map': case 'flow': {
      const parts = list(raw.parts).slice(0, 40).flatMap(p => {
        const pid = slug(p.id), t = str(p.title, 50), at = obj(p.at)
        return pid && t ? [clean({ id: pid, title: t, kind: one(p.kind, PART_KINDS, 'service'), text: str(p.text, 500), group: slug(p.group), scene: slug(p.scene), picture: drawing(p.picture, 40_000), state: STATES.includes(p.state as NodeState) ? (p.state as NodeState) : undefined, at: num(at.col) !== undefined && num(at.row) !== undefined ? { col: num(at.col)!, row: num(at.row)! } : undefined })] : []
      })
      if (!parts.length) return bad('A map needs `parts`, each with an `id` and a `title`.')
      const has = new Set(parts.map(p => p.id))
      const links = list(raw.links).flatMap(l => {
        const [from, to] = [slug(l.from), slug(l.to)]
        if (!from || !to || !has.has(from) || !has.has(to)) { issues.push({ level: 'fix', where: `link ${String(l.from)} to ${String(l.to)}`, text: 'One end is not a part.' }); return [] }
        return [clean({ id: slug(l.id) ?? `${from}--${to}`, from, to, label: str(l.label, 40), kind: one(l.kind, ['call', 'event', 'data'] as const, 'call') })]
      })
      const names = new Set([...has, ...links.map(l => l.id)])
      base.steps?.forEach(s => [...(s.focus ?? []), ...(s.send ?? [])].forEach(x => { if (!names.has(x)) issues.push({ level: 'fix', where: `step "${s.title}"`, text: `"${x}" is not a part or link. A link's id is "from--to" unless you set one.` }) }))
      const groups = list(raw.groups).flatMap(g => (slug(g.id) ? [{ id: slug(g.id)!, title: str(g.title, 50) ?? slug(g.id)! }] : []))
      return { scene: { ...base, kind: raw.kind as 'map' | 'flow', parts, links, groups }, issues }
    }
    case 'sequence': {
      const actors = list(raw.actors).slice(0, 8).flatMap(a => (slug(a.id) ? [clean({ id: slug(a.id)!, title: str(a.title, 40) ?? slug(a.id)!, kind: PART_KINDS.find(k => k === a.kind) })] : []))
      const has = new Set(actors.map(a => a.id))
      const messages = list(raw.messages).slice(0, 40).flatMap((m, i) => (has.has(slug(m.from) ?? '') && has.has(slug(m.to) ?? '') && str(m.label) ? [clean({ id: slug(m.id) ?? `m${i + 1}`, from: slug(m.from)!, to: slug(m.to)!, label: str(m.label, 60)!, kind: one(m.kind, ['call', 'event', 'reply'] as const, 'call'), text: str(m.text, 400) })] : []))
      if (actors.length < 2 || !messages.length) return bad('A sequence needs two `actors` and `messages` between them.')
      return { scene: { ...base, kind: 'sequence', actors, messages }, issues }
    }
    case 'tree': {
      const item = (r: Raw, depth: number): { name: string } & Raw => clean({ name: str(r.name, 80) ?? '?', text: str(r.text, 240), state: STATES.find(s => s === r.state), children: depth < 6 && Array.isArray(r.children) ? list(r.children).slice(0, 40).map(c => item(c, depth + 1)) : undefined })
      if (!str(obj(raw.root).name)) return bad('A tree needs a `root` with a `name`.')
      return { scene: { ...base, kind: 'tree', root: item(obj(raw.root), 0) as never }, issues }
    }
    case 'compare': {
      const side = (r: Raw, or: string) => ({ title: str(r.title, 50) ?? or, items: Array.isArray(r.items) ? r.items.flatMap(i => str(i, 200) ?? []).slice(0, 10) : [] })
      return { scene: { ...base, kind: 'compare', before: side(obj(raw.before), 'Before'), after: side(obj(raw.after), 'After') }, issues }
    }
    case 'timeline': {
      const bars = list(raw.bars).slice(0, 24).flatMap((x, i) => (str(x.title) && num(x.start) !== undefined && num(x.end) !== undefined ? [clean({ id: slug(x.id) ?? `b${i + 1}`, title: str(x.title, 60)!, start: num(x.start)!, end: Math.max(num(x.start)!, num(x.end)!), track: slug(x.track), text: str(x.text, 300) })] : []))
      return bars.length ? { scene: { ...base, kind: 'timeline', unit: str(raw.unit, 20), ...(raw.clock === true ? { clock: true } : {}), bars }, issues } : bad('A timeline needs `bars` with `title`, `start` and `end`.')
    }
    case 'mockup': {
      const kinds = ['bar', 'title', 'text', 'button', 'image', 'input', 'list', 'map', 'tabs', 'row'] as const
      const blocks = list(raw.blocks).slice(0, 24).map((x, i) => clean({ id: slug(x.id) ?? `k${i + 1}`, kind: one(x.kind, kinds, 'text'), label: str(x.label, 120), note: str(x.note, 300), items: Array.isArray(x.items) ? x.items.flatMap(y => str(y, 80) ?? []).slice(0, 8) : undefined }))
      return blocks.length ? { scene: { ...base, kind: 'mockup', frame: one(raw.frame, ['phone', 'browser'] as const, 'browser'), blocks }, issues } : bad('A mock-up needs `blocks`.')
    }
    case 'chart': {
      const labels = Array.isArray(raw.labels) ? raw.labels.map(String).slice(0, 40) : []
      const series = list(raw.series).slice(0, 5).flatMap(s => (Array.isArray(s.values) ? [clean({ name: str(s.name, 40) ?? 'Series', values: s.values.map(v => num(v) ?? 0).slice(0, labels.length), color: isHex(s.color) ? s.color : undefined })] : []))
      return labels.length && series.length ? { scene: { ...base, kind: 'chart', chart: one(raw.chart, ['bar', 'line'] as const, 'bar'), unit: str(raw.unit, 20), labels, series }, issues } : bad('A chart needs `labels` and `series` with `values`.')
    }
    case 'handmade': {
      const html = typeof raw.html === 'string' ? raw.html : ''
      if (!html.trim()) return bad('A handmade scene needs `html`.')
      if (html.length > 400_000) return bad('Keep a handmade scene under 400 KB.')
      return { scene: { ...base, kind: 'handmade', html }, issues }
    }
  }
}

/** How deep scenes may sit inside scenes. */
export const MAX_DEPTH = 3
function depthFrom(scenes: Board['scenes'], id: string, seen: string[] = []): number {
  const s = scenes[id]
  if (!s || seen.includes(id)) return seen.includes(id) ? 99 : 0
  if (s.kind !== 'map' && s.kind !== 'flow') return 1
  return 1 + Math.max(0, ...s.parts.map(p => (p.scene ? depthFrom(scenes, p.scene, [...seen, id]) : 0)))
}

export function applyScene(b: Board, raw: Raw, now: number): { board: Board; scene: Scene | null; issues: Issue[] } {
  const read = readScene(obj(raw.scene))
  if (!read.scene) return { board: b, ...read }
  const scenes = { ...b.scenes, [read.scene.id]: read.scene }
  if (Object.keys(scenes).some(id => depthFrom(scenes, id) > MAX_DEPTH)) return { board: b, scene: null, issues: [{ level: 'fix', where: read.scene.id, text: `Scenes may sit at most ${MAX_DEPTH} deep, and never inside themselves.` }] }
  const on = slug(raw.node)
  const nodes = on ? b.nodes.map(n => (n.id === on ? clean({ ...n, scene: read.scene!.id, sceneWanted: undefined }) : n)) : b.nodes
  const issues = [...read.issues, ...checkScene(read.scene)]
  if (on && !b.nodes.some(n => n.id === on)) issues.push({ level: 'fix', where: on, text: 'There is no such node, so nothing opens this scene yet.' })
  return { board: { ...b, scenes, nodes, updatedAt: now }, scene: read.scene, issues }
}

export type SessionEvent =
  | { kind: 'busy'; on: boolean }
  | { kind: 'agent.start'; id: string; name: string; type?: string; node?: string }
  | { kind: 'agent.now'; id: string; now: string }
  | { kind: 'agent.end'; id: string; ok: boolean }
  | { kind: 'main.now'; now: string }
  | { kind: 'ended' }

/** What the plugin notices by itself. An agent that ends never marks its step done: the main agent checks that. */
export function applyEvent(b: Board, e: SessionEvent, now: number): Board {
  const agents = (fn: (a: AgentOnBoard) => AgentOnBoard, id: string) => b.agents.map(a => (a.id === id ? fn(a) : a))
  switch (e.kind) {
    case 'busy': return b.busy === e.on ? b : { ...b, busy: e.on, live: true }
    case 'main.now': return { ...b, agents: b.agents.some(a => a.id === 'main') ? agents(a => ({ ...a, now: e.now, tools: a.tools + 1, state: 'running' }), 'main') : [{ id: 'main', name: 'Claude', state: 'running', now: e.now, tools: 1, startedAt: now }, ...b.agents] }
    case 'agent.start': {
      const node = b.nodes.find(n => n.id === e.node)
      return {
        ...b, updatedAt: now,
        agents: [...b.agents.filter(a => a.id !== e.id), clean<AgentOnBoard>({ id: e.id, name: e.name, kind: e.type, node: node?.id, state: 'running', tools: 0, startedAt: now })].slice(-60),
        nodes: node && node.state === 'planned' ? b.nodes.map(n => (n.id === node.id ? stamp({ ...n, state: 'working', by: n.by ?? e.name }, n.state, now) : n)) : b.nodes,
        log: [...b.log, clean({ at: now, text: `${e.name} started`, node: node?.id, by: e.name })].slice(-400),
      }
    }
    case 'agent.now': return { ...b, agents: agents(a => ({ ...a, now: e.now, tools: a.tools + 1 }), e.id) }
    case 'agent.end': {
      const a = b.agents.find(x => x.id === e.id)
      return { ...b, updatedAt: now, agents: agents(x => clean({ ...x, state: e.ok ? 'finished' : 'failed', now: undefined, endedAt: now }), e.id), log: a ? [...b.log, clean({ at: now, text: `${a.name} ${e.ok ? 'finished' : 'stopped early'}`, node: a.node, by: a.name })].slice(-400) : b.log }
    }
    case 'ended': return { ...b, live: false, busy: false, agents: b.agents.map(a => (a.state === 'running' ? clean({ ...a, state: 'finished' as const, now: undefined, endedAt: now }) : a)) }
  }
}

const URGENT: readonly Feedback['kind'][] = ['answer', 'pause', 'resume']
/** Whether it goes to the agent at once, or waits for its next report. */
export const isUrgent = (f: Pick<Feedback, 'kind'>): boolean => URGENT.includes(f.kind)

/** The words the agent reads for what the user did on the board. */
export function wordsFor(b: Board, items: Feedback[]): string {
  const name = (id?: string) => {
    if (!id) return ''
    const n = b.nodes.find(x => x.id === id), a = b.asks.find(x => x.id === id), note = b.notes.find(x => x.id === id), l = b.loops?.find(x => x.id === id && !n)
    return l ? ` on the loop "${l.title ?? l.id}" (loop ${l.id})` : n ? ` on "${n.title}" (node ${n.id})` : a ? ` to your question "${a.text}"` : note ? ` on your note "${note.text}"` : ` on ${id}`
  }
  const line = (f: Feedback): string => {
    switch (f.kind) {
      case 'answer': return `Answer${name(f.on)}: ${f.text}`
      case 'comment': return `Comment${name(f.on)}: ${f.text}`
      case 'change': return `Please change${name(f.on)}: ${f.text}`
      case 'explain': return `Please explain${name(f.on)} with a scene.${f.text ? ` ${f.text}` : ''}`
      case 'skip': return `Please skip the step${name(f.on)}.${f.text ? ` ${f.text}` : ''}`
      case 'add': return `Please add a step${name(f.on)}: ${f.text}`
      case 'move': return `Please reorder${name(f.on)}: ${f.text}`
      case 'edit': return f.text
      case 'pause': return 'Please pause: finish what you are in the middle of, then wait for me.'
      case 'resume': return 'Please continue.'
    }
  }
  return items.map(f => `- [${f.id}] ${line(f)}`).join('\n')
}
