import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fits } from '../../shared/edit'
import { COL, PIN, anglesOf, boxesOf, isTilted, lay, layoutNodes, layoutPlan, looseOf, ringRect, route, rowOf, thread, unlay, way, type Point, type Ring, type Site } from '../../shared/layout'
import { isBegun, isLate, loopOf, reached } from '../../shared/loops'
import type { Board, BoardEdge, BoardNode } from '../../shared/types'
import { steer, type Box, type Camera } from '../camera'
import { Icon, STATE_ICON, type IconName } from '../ui/icons'
import { useWords, whenText } from '../strings'
import { BLOCK, MATRIX, highOf, isBlocks, plank, sayOn } from '../../shared/tilt'
import { Block, FRONT } from './Block'
import { Floor, floorOf } from './Floor'
import { Gate, RingArt, RingWords, arc, colorOf, ringStyle } from './Ring'

/** Where each step stands on the grid the lines are laid on. */
export function flatOf(board: Board): Map<string, Point> {
  return new Map([...layoutNodes(board)].map(([id, c]) => [id, { x: c.col * COL, y: c.row * rowOf(board) }]))
}
/** Where each step is seen: the same, unless the floor is tilted. */
export const placesOf = (board: Board): Map<string, Point> => (isTilted(board) ? new Map([...flatOf(board)].map(([id, p]) => [id, lay(p)])) : flatOf(board))
/** What a step takes around its place: to each side, up and down. */
export const reachOf = (board: Board) => (board.look.tilt && !isBlocks(board) ? { side: 108, up: board.nodes.some(n => n.picture) ? 134 : 40, down: 112 } : isTilted(board) ? { side: 150, up: board.nodes.some(n => n.picture) ? 118 : 78, down: 80 + highOf(board) } : { side: 104, up: 44, down: 110 })
export function boxOf(points: Point[], board?: Board): Box {
  if (!points.length) return { x: -200, y: -120, w: 400, h: 240 }
  if (board && isTilted(board)) {
    const r = reachOf(board), x = Math.min(...points.map(p => p.x)) - r.side, y = Math.min(...points.map(p => p.y)) - r.up
    return { x, y, w: Math.max(...points.map(p => p.x)) + r.side - x, h: Math.max(...points.map(p => p.y)) + r.down - y }
  }
  const x0 = Math.min(...points.map(p => p.x)) - 110, y0 = Math.min(...points.map(p => p.y)) - 50
  return { x: x0, y: y0, w: Math.max(...points.map(p => p.x)) + 110 - x0, h: Math.max(...points.map(p => p.y)) + 100 - y0 }
}

/** The whole plan, with the rings and all their titles. */
export function frameOf(board: Board): Box {
  const { cells, rings } = layoutPlan(board), row = rowOf(board), tilted = isTilted(board), b = boxOf([...cells.values()].map(c => ({ x: c.col * COL, y: c.row * row })).map(p => (tilted ? lay(p) : p)), board)
  if (!rings.length) return b
  if (tilted) { const all = rings.map(g => leaning(g, row)), x = Math.min(b.x, ...all.map(r => r.x)), y = Math.min(b.y, ...all.map(r => r.y)); return { x, y, w: Math.max(b.x + b.w, ...all.map(r => r.x + r.w)) - x, h: Math.max(b.y + b.h, ...all.map(r => r.y + r.h)) - y } }
  const all = rings.map(g => ringRect(g, row, board.nodes.some(n => n.picture))), x = Math.min(b.x, ...all.map(r => r.x0 - 14)), y = Math.min(b.y, ...all.map(r => r.y0 - 14))
  return { x, y, w: Math.max(b.x + b.w, ...all.map(r => r.x1 + 14)) - x, h: Math.max(b.y + b.h, ...all.map(r => r.y1 + 14)) - y }
}
/** A ring on a tilted floor, with the blocks that stand on it. */
const leaning = (g: Ring, row: number): Box => { const c = lay({ x: g.col * COL, y: g.row * row }), w = g.r * Math.SQRT2 + 130, h = g.r / Math.SQRT2 + 120; return { x: c.x - w, y: c.y - h, w: 2 * w, h: 2 * h + 20 } }
export function ringBox(board: Board, id: string): Box | undefined {
  const g = layoutPlan(board).rings.find(x => x.loop.id === id)
  if (g && isTilted(board)) return leaning(g, rowOf(board))
  const r = g && ringRect(g, rowOf(board), board.nodes.some(n => n.picture))
  return r && { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }
}

const TYPE_ICON: Partial<Record<BoardNode['type'], IconName>> = { decision: 'fork', question: 'question', finding: 'spark', output: 'box', milestone: 'flag' }

export const drawn = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

/** A step with a drawing of its own: the drawing says what it is, the badge how it stands. */
function Picture({ node, svg, still }: { node: BoardNode; svg: string; still: boolean }) {
  return (
    <span className="mark pictured" aria-hidden="true">
      <img className="picture" alt="" draggable={false} src={drawn(svg)} />
      <span className="badge">{node.state === 'working' && !still && <i className="breath" />}<Icon name={node.state === 'planned' ? TYPE_ICON[node.type] ?? 'dot' : STATE_ICON[node.state]} size={16} /></span>
    </span>
  )
}

/** The lines between the steps. Those on a ring are the ring itself; one that leads to a step on a ring ends where the ring begins. */
export function linesOf(board: Board, places: Map<string, Point>, rings: Ring[] = layoutPlan(board).rings): (BoardEdge & { d: string; past: boolean; /** Where a way out leaves its ring, and how far on it is clear of the titles. */ from0?: Point; dir?: number; clear?: number; /** Its corners, when it runs along a floor between blocks. */ points?: Point[]; /** What its words must not cover, among steps standing on tilted ground. */ sites?: Site[] })[] {
  const { look } = board, row = rowOf(board), byId = new Map(board.nodes.map(n => [n.id, n]))
  const ringOf = (id: string) => rings.find(g => g.loop.steps.includes(id)), mid = (g: Ring): Point => ({ x: g.col * COL, y: g.row * row })
  const upright = isTilted(board) && !isBlocks(board), put = (p: Point) => (upright ? lay(p) : p)
  const title = (n: BoardNode) => (n.title.length > 18 ? 2 : 1)
  const all = board.nodes.map(n => [n.id, { ...put(places.get(n.id)!), picture: !!n.picture, tall: upright, big: n.type === 'milestone', lines: title(n) }] as const)
  const drawings = board.nodes.some(n => n.picture)
  const sites = new Map<string, Site>(all)
  return board.edges.flatMap(e => {
    const g = ringOf(e.from), h = ringOf(e.to), one = sites.get(e.from), two = sites.get(e.to)
    if (!one || !two || (g && g === h)) return []
    const from = byId.get(e.from)!, to = byId.get(e.to)!, begun = ['done', 'working', 'waiting', 'failed'].includes(to.state)
    const past = (g ? !!g.loop.done : from.state === 'done') && (h ? isBegun(board, h.loop) : begun)
    if (upright) {
      // Upright steps are judged as they are seen, so the line is laid there too. A ring is an ellipse.
      const [p, q] = [g ? lay(mid(g)) : one, h ? lay(mid(h)) : two], dir = q.x >= p.x ? 1 : -1, wide = (r: Ring) => r.r * Math.SQRT2, end = (r: Ring, to: number) => lay({ x: mid(r).x + to * r.r, y: mid(r).y })
      const a: Site = g ? { ...end(g, dir), dot: true } : one, b: Site = h ? { ...end(h, -dir), dot: true } : two
      const others = [...all.filter(([id]) => id !== e.from && id !== e.to).map(([, s]) => s), ...rings.filter(x => x !== g && x !== h).map<Site>(x => { const m = lay(mid(x)), w = wide(x) + 20; return { ...m, room: { x0: m.x - w, x1: m.x + w, y0: m.y - w / 2, y1: m.y + w / 2 } } })]
      const { d } = look.edge === 'thread' ? { d: thread(a, b) } : way(a, b, others, look.edge === 'transit' ? 'rails' : look.edge)
      return [{ ...e, past, d, sites: all.map(([, s]) => s), ...(g ? { from0: { x: a.x, y: a.y }, dir, clear: 70 } : {}) }]
    }
    // A ring is met at its left or its right, where no step stands.
    const [p, q] = [g ? mid(g) : one, h ? mid(h) : two], dir = q.x >= p.x ? 1 : -1, pin = look.edge === 'thread' ? PIN : 0
    const a: Site = g ? { x: p.x + dir * g.r, y: p.y + pin, dot: true } : one, b: Site = h ? { x: q.x - dir * h.r, y: q.y + pin, dot: true } : two
    const others = [...all.filter(([id]) => id !== e.from && id !== e.to).map(([, p]) => p), ...rings.filter(x => x !== g && x !== h).map<Site>(x => { const m = mid(x); return { ...m, room: { x0: m.x - x.r - 20, x1: m.x + x.r + 20, y0: m.y - x.r - 20, y1: m.y + x.r + 20 } } })]
    if (look.node === 'block') { const { d, points } = plank({ ...a, y: p.y }, { ...b, y: q.y }, others, highOf(board)); return [{ ...e, past, d, points, ...(g ? { from0: { x: a.x, y: p.y }, dir, clear: 60 } : {}) }] }
    return [{ ...e, past, ...(g ? { from0: { x: a.x, y: p.y }, dir, clear: Math.max(52, ringRect(g, row, drawings).x1 - p.x - g.r + 16) } : {}), d: look.edge === 'transit' && !drawings && !rings.length ? route(a, b, others) : look.edge === 'thread' ? thread(a, b) : way(a, b, others, look.edge === 'transit' ? 'rails' : look.edge).d }]
  })
}

/** The mark of a node: its outline says what it is, its ring and icon say how it stands. */
function Mark({ node, still }: { node: BoardNode; still: boolean }) {
  const big = node.type === 'milestone', r = big ? 28 : 21, size = 80, c = size / 2, len = 2 * Math.PI * r
  const icon: IconName = node.state === 'planned' ? TYPE_ICON[node.type] ?? 'dot' : STATE_ICON[node.state]
  const shape = (rad: number, props: React.SVGProps<SVGPathElement>) => {
    if (node.type === 'decision') return <path d={`M${c} ${c - rad * 1.24}L${c + rad * 1.24} ${c}L${c} ${c + rad * 1.24}L${c - rad * 1.24} ${c}Z`} strokeLinejoin="round" {...props} />
    if (node.type === 'question' || node.type === 'output') return <path d={`M${c - rad + 7} ${c - rad}h${2 * rad - 14}a7 7 0 0 1 7 7v${2 * rad - 14}a7 7 0 0 1-7 7h-${2 * rad - 14}a7 7 0 0 1-7-7v-${2 * rad - 14}a7 7 0 0 1 7-7z`} {...props} />
    return <path d={`M${c} ${c - rad}a${rad} ${rad} 0 1 1-.01 0z`} {...props} />
  }
  return (
    <span className="mark" aria-hidden="true">
      {node.state === 'working' && !still && <i className="breath" />}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {big && shape(r + 7, { className: 'halo' })}
        {shape(r, { className: 'base' })}
        {node.state === 'working' && <circle className="arc" cx={c} cy={c} r={r} strokeDasharray={`${Math.max(0.12, node.progress ?? 0.25) * len} ${len}`} />}
      </svg>
      <em><Icon name={icon} size={big ? 27 : 22} /></em>
    </span>
  )
}

/** The point of a line that ends on a block. */
function Tip({ points }: { points: Point[] }) {
  const z = points.at(-1)!, y = points.at(-2)!, turn = (Math.atan2(z.y - y.y, z.x - y.x) * 180) / Math.PI
  return <path className="tip" d="M-13 -9L2 0L-13 9" transform={`translate(${z.x} ${z.y}) rotate(${turn})`} />
}
/** What a line says, written along it. */
function Said({ points, text, high }: { points: Point[]; text: string; high: number }) {
  const at = sayOn(points, text, high)
  return !at ? <desc data-unsaid>{text}</desc> : <text className="said-on" transform={`translate(${at.x} ${at.y}) rotate(${at.turn})`} y={at.turn ? 18 : -9} textAnchor="middle">{text}</text>
}

/** What a line says, beside its middle, where it covers no step. */
function Along({ d, sites, text }: { d: string; sites: Site[]; text: string }) {
  const at = useMemo(() => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d)
    const n = path.getTotalLength(), w = text.length * 4 + 10, walls = sites.flatMap(s => Object.values(boxesOf(s)))
    for (const t of [0.5, 0.44, 0.56, 0.38, 0.62, 0.3, 0.7]) for (const side of [-19, 19]) {
      const p = path.getPointAtLength(n * t), a = path.getPointAtLength(n * t - 6), b = path.getPointAtLength(n * t + 6), l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      // The steeper the line, the further its words stand beside it.
      const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, up = ny < 0 ? -1 : 1, k = side + Math.sign(side) * Math.abs(nx) * (w - 8), x = p.x + nx * k * up, y = p.y + ny * k * up
      if (walls.every(r => x + w < r.x0 || x - w > r.x1 || y + 11 < r.y0 || y - 11 > r.y1)) return { x, y }
    }
    return undefined
  }, [d, text])
  return at ? <text className="said-on along" x={at.x} y={at.y + 5} textAnchor="middle">{text}</text> : <desc data-unsaid>{text}</desc>
}

/** On tilted ground the small map stands in the corner with the most room: above or below. */
export function mapAbove(board: Board): boolean {
  if (!isTilted(board) || !board.nodes.length) return false
  const b = frameOf(board), all = [...placesOf(board).values()], room = (y: number) => Math.min(...all.map(p => Math.hypot((b.x + b.w - p.x) / b.w, (y - p.y) / b.h)))
  return room(b.y) > room(b.y + b.h)
}

const NONE: ReadonlyMap<string, string> = new Map(), NOBODY: ReadonlySet<string> = new Set()
export function World({ board, cam, from = 0, onLeave, selected, highlight, fresh = NOBODY, doubts = NONE, onPlace, onNoRoom, onSelect, onLoop, onOpen, fade }: {
  /** The middle of a ring was pressed. */ onLoop?: (id: string) => void
  /** Steps with news since the person last looked. */ fresh?: ReadonlySet<string>
  /** What to say of a step whose state may no longer be true. */ doubts?: ReadonlyMap<string, string>
  /** While the person arranges the map: a step was put somewhere. */ onPlace?: ((id: string, at: { col: number; row: number }) => void) | undefined; onNoRoom?: () => void
  board: Board; cam: Camera; /** The side a turned page comes in from: 1 right, -1 left, 0 it was simply there. */ from?: number; /** This map is about to be taken away. */ onLeave?: (el: HTMLElement) => void; selected?: string | undefined; highlight: string[]; onSelect: (id: string) => void; onOpen: (id: string, at: Point) => void; fade: boolean
}) {
  const host = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), deep = useRef<HTMLDivElement>(null)
  const t = useWords()
  const plan = useMemo(() => layoutPlan(board), [board.nodes, board.edges, board.tracks, board.loops, board.look.node, !!board.look.ground]), settled = useMemo(() => flatOf(board), [plan])
  const { look } = board, row = rowOf(board), tilted = isTilted(board), blocks = isBlocks(board), high = highOf(board), seen = (p: Point) => (tilted ? lay(p) : p)
  const room = useMemo(() => frameOf(board), [settled])
  /** The step in the person's hand, and the free place under it. */
  const [held, setHeld] = useState<{ id: string; p: Point; to: { col: number; row: number }; ok: boolean; down: boolean }>()
  useEffect(() => { if (held && !held.down) setHeld(undefined) }, [board.nodes])
  // A step on a ring takes the ring along.
  const along = held && loopOf(board, held.id), away = held ? { x: held.p.x - settled.get(held.id)!.x, y: held.p.y - settled.get(held.id)!.y } : { x: 0, y: 0 }
  const places = useMemo(() => (held ? new Map([...settled].map(([id, p]) => [id, id === held.id || along?.steps.includes(id) ? { x: p.x + away.x, y: p.y + away.y } : p])) : settled), [settled, held])
  const rings = useMemo(() => plan.rings.map(g => (along?.id === g.loop.id ? { ...g, col: g.col + away.x / COL, row: g.row + away.y / row } : g)), [plan, held])
  const loose = useMemo(() => (board.nodes.length ? looseOf(board) : NOBODY), [board.nodes, board.edges])
  const place = (id: string, to: { col: number; row: number }) => { if (fits(board, id, to)) onPlace?.(id, to); else { onNoRoom?.(); setHeld(undefined) } }
  const drag = (id: string) => (e: React.PointerEvent<HTMLElement>) => {
    if (!onPlace || e.button !== 0) return
    e.preventDefault(); e.currentTarget.focus()
    const el = e.currentTarget, start = settled.get(id)!, x0 = e.clientX, y0 = e.clientY
    let now: typeof held
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent) => {
      const k = cam.view.k, by = { x: (m.clientX - x0) / k, y: (m.clientY - y0) / k }, on = tilted ? unlay(by) : by, p = { x: start.x + on.x, y: start.y + on.y }
      if (!now && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return
      const half = (v: number) => Math.round(v * 2) / 2, ringed = !!loopOf(board, id)
      const to = ringed ? { col: start.x / COL + half((p.x - start.x) / COL), row: start.y / row + half((p.y - start.y) / row) } : { col: half(p.x / COL), row: half(p.y / row) }
      now = { id, p, to, ok: fits(board, id, to), down: true }
      setHeld(now)
    }
    const up = (m: PointerEvent) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      if (!now || m.type === 'pointercancel') return setHeld(undefined)
      setHeld(now.ok ? { ...now, p: { x: now.to.col * COL, y: now.to.row * row }, down: false } : undefined)
      place(id, now.to)
    }
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  const nudge = (id: string) => (e: React.KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]
    if (!onPlace || !d || e.shiftKey) return
    e.preventDefault()
    const p = settled.get(id)!, c = { col: p.x / COL, row: p.y / row }
    // Past the steps in the way, to the next free place.
    for (let i = 1; i < 12; i++) { const to = { col: c.col + d[0] * i, row: c.row + d[1] * i }; if (fits(board, id, to)) return place(id, to) }
  }
  const color = (track?: string) => board.tracks.find(x => x.id === track)?.color ?? look.palette.accent
  const byId = new Map(board.nodes.map(n => [n.id, n]))
  const lines = useMemo(() => linesOf(board, places, rings), [board.nodes, board.edges, places, rings, look.edge])
  const gates = [...new Map(lines.flatMap(e => (e.from0 ? [[`${e.from0.x} ${e.from0.y}`, { ...e.from0, dir: e.dir!, clear: e.clear!, open: !!loopOf(board, e.from)?.done }] as const] : []))).values()]
  useLayoutEffect(() => {
    const el = host.current!
    const draw = () => { world.current!.style.transform = cam.transform(); if (deep.current) deep.current.style.transform = cam.transform(); el.classList.toggle('far', cam.view.k < 0.5) }
    const off = cam.on(draw), away = steer(el, cam)
    const ro = new ResizeObserver(() => cam.resize(el.clientWidth, el.clientHeight))
    ro.observe(el); cam.resize(el.clientWidth, el.clientHeight); draw()
    return () => { off(); away(); ro.disconnect() }
  }, [cam, !!floorOf(board)])

  useLayoutEffect(() => { const el = host.current!; return () => onLeave?.(el) }, [])

  // A step that was just finished gets one small moment.
  const was = useRef(new Map(board.nodes.map(n => [n.id, n.state])))
  useEffect(() => {
    for (const n of board.nodes) {
      const old = was.current.get(n.id)
      if (old && old !== n.state && n.state === 'done') host.current?.querySelector(`[data-node="${n.id}"] .mark`)?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    }
    was.current = new Map(board.nodes.map(n => [n.id, n.state]))
  }, [board.nodes])

  const lit = highlight.length ? new Set(highlight) : null
  // Nearer blocks stand in front.
  const depth = new Map([...places].sort(([, p], [, q]) => p.x + p.y - q.x - q.y).map(([id], i) => [id, i + 1]))
  const ground = look.ground && <img className={`ground ${look.ground.fade ?? tilted ? 'fading' : ''}`} alt="" draggable={false} src={drawn(look.ground.svg)} style={{ left: look.ground.at.col * COL, top: look.ground.at.row * row, width: look.ground.size.cols * COL, height: look.ground.size.rows * row }} />
  const floor = floorOf(board), under = floor && <div className="endless"><div ref={deep} className="world"><svg width="1" height="1" aria-hidden="true"><Floor floor={floor} box={room} high={blocks ? high : 0} /></svg></div></div>
  const tray = loose.size > 0 && (() => { const b = boxOf([...loose].map(id => settled.get(id)!)); return <div className="tray" style={{ left: b.x - 6, top: b.y - 34, width: b.w + 12, height: b.h + 40 }}><span>{t.loose}</span></div> })()
  const target = held?.down && <div className="target" data-ok={held.ok} style={{ left: held.to.col * COL, top: held.to.row * row }} />
  const ways = (
        <svg className={`lines ${look.edge === 'thread' ? 'over' : ''}`} width="1" height="1">
          {lines.map(e => {
            const to = byId.get(e.to)!, { past } = e
            return <g key={e.id} data-from={e.from} data-to={e.to} className={`${look.edge} ${past ? 'past' : 'ahead'} ${lit && !(lit.has(e.from) && lit.has(e.to)) ? 'dim' : ''}`} style={{ color: color(e.track ?? to.track) }}><path className="bed" d={e.d} /><path className="rail" d={e.d} />{e.points && <Tip points={e.points} />}{e.points && e.label && <Said points={e.points} text={e.label} high={high} />}{e.sites && e.label && <Along d={e.d} sites={e.sites} text={e.label} />}</g>
          })}
        </svg>
  )
  const ringArt = rings.map(g => {
          const c = colorOf(board, g.loop), dim = !!lit && !g.loop.steps.some(id => lit.has(id)), at = { x: g.col * COL, y: g.row * row }, i = reached(board, g.loop), id = g.loop.steps[i], angles = anglesOf(g.loop.steps.length)
          const moving = look.traveller !== 'none' && !fade && angles.length > 0 && id && byId.get(id)?.state === 'working' && !doubts.has(id)
          return <div key={g.loop.id} className={`ringhost ${dim ? 'dim' : ''}`}>
            <div className="ringat" style={{ left: at.x, top: at.y }}><RingArt board={board} ring={g} still={fade || g.loop.steps.some(s => doubts.has(s))} /></div>
            {moving && <i className={`traveller ${look.traveller}`} style={{ offsetPath: `path('${arc(g.r, i ? angles[i - 1]! : g.loop.past.length ? angles.at(-1)! : 180, angles[i]!, at)}')`, color: c, animationDuration: `${7 * (look.pace ?? 1)}s` }} />}
          </div>
        })
  const gate = gates.map(g => <Gate key={`${g.x} ${g.y}`} kind={ringStyle(look).gate} open={g.open} at={blocks ? lay({ x: g.x + g.dir * g.clear, y: g.y }) : { x: g.x + g.dir * g.clear, y: g.y }} dir={g.dir} />)
  const travellers = look.traveller !== 'none' && !fade && lines.filter(e => byId.get(e.to)!.state === 'working' && !doubts.has(e.to) && !(loopOf(board, e.to)?.past.length)).map(e => (
          <i key={e.id} className={`traveller ${look.traveller}`} style={{ offsetPath: `path('${e.d}')`, color: color(e.track ?? byId.get(e.to)!.track), animationDuration: `${7 * (look.pace ?? 1)}s` }} />
        ))
  const ringText = rings.map(g => <div key={g.loop.id} className={`ringat words ${lit && !g.loop.steps.some(id => lit.has(id)) ? 'dim' : ''}`} style={{ left: seen({ x: g.col * COL, y: g.row * row }).x, top: seen({ x: g.col * COL, y: g.row * row }).y }}><i className="ringhook" data-target={g.loop.id} style={{ left: (tilted ? g.r * Math.SQRT2 : g.r) - 4 }} /><RingWords board={board} ring={g} selected={selected === `loop:${g.loop.id}`} tab={fade ? -1 : 0} onSelect={() => onLoop?.(g.loop.id)} /></div>)
  const steps = board.nodes.map(n => {
          const p = seen(places.get(n.id)!)
          return (
            <div key={n.id} data-node={n.id} data-flat={blocks ? `${places.get(n.id)!.x} ${places.get(n.id)!.y} ${high}` : undefined} data-target={n.id} data-state={n.state} data-type={n.type} data-ring={!!loopOf(board, n.id) || undefined} data-doubt={doubts.has(n.id) || undefined} data-late={isLate(n, Date.now()) && !board.isExample || undefined} className={`node ${selected === n.id ? 'selected' : ''} ${fresh.has(n.id) ? 'fresh' : ''} ${held?.id === n.id ? 'held' : ''} ${lit ? (lit.has(n.id) ? 'lit' : 'dim') : ''}`} style={{ left: p.x, top: p.y, '--track': color(n.track), ...(tilted ? { zIndex: depth.get(n.id) } : {}) } as React.CSSProperties}>
              <button className="nodebutton" tabIndex={fade ? -1 : 0} aria-label={`${n.title}. ${doubts.get(n.id) ?? t.states[n.state]}`} onPointerDown={drag(n.id)} onKeyDown={nudge(n.id)} onClick={() => { if (!onPlace) onSelect(n.id) }} onDoubleClick={e => { if (!onPlace && n.scene && board.scenes[n.scene]) onOpen(n.id, { x: e.clientX, y: e.clientY }) }}>
                {blocks && <Block node={n} high={high} corner={look.corner} still={doubts.has(n.id)} />}
                {n.picture ? <Picture node={n} svg={n.picture} still={doubts.has(n.id)} /> : <Mark node={n} still={doubts.has(n.id)} />}
                <span className="plate" style={blocks ? { left: 140 + FRONT.x, top: 70 + FRONT.y, width: BLOCK.w, height: high, padding: `0 ${look.corner > 10 ? 4 : 11}px 0 ${Math.max(11, look.corner * 0.6 + 8)}px` } : undefined}>
                  <b data-fit>{n.title}</b>
                  <small>{doubts.get(n.id) ?? <>{t.states[n.state]}{n.by && n.state === 'working' ? `, ${n.by}` : ''}{n.due !== undefined && n.state === 'planned' ? `, ${whenText(n.due, t.lang)}` : ''}</>}{!!n.results?.length && <span className="hasresults" title={t.results}><Icon name="picture" size={12} />{n.results.length}</span>}</small>
                </span>
              </button>
              {n.scene && board.scenes[n.scene] && <button className="peek" tabIndex={fade ? -1 : 0} title={t.openScene} aria-label={`${t.openScene}: ${n.title}`} onClick={() => { const r = host.current!.querySelector(`[data-node="${n.id}"] .mark`)!.getBoundingClientRect(); onOpen(n.id, { x: r.x + r.width / 2, y: r.y + r.height / 2 }) }}><Icon name="inside" size={15} /></button>}
            </div>
          )
        })
  return (
    <div ref={host} className={`stagehost ${fade ? 'faded' : ''} ${from ? 'turned' : ''}`} style={{ '--from': from } as React.CSSProperties} aria-hidden={fade}>
      {under}
      <div ref={world} className={`world nodes-${look.node} ${tilted ? 'tilted' : ''}`}>
        {tilted && !blocks ? <>
          <div className="floor" style={{ transform: MATRIX }}>{ground}{tray}{target}{ringArt}</div>
          {ways}{gate}{travellers}{ringText}{steps}
        </> : tilted ? <>
          <div className="floor" style={{ transform: `translateY(${high}px) ${MATRIX}` }}>{ground}<svg className="lines shadows" width="1" height="1" aria-hidden="true">{lines.map(e => <path key={e.id} d={e.d} />)}</svg></div>
          <div className="floor" style={{ transform: MATRIX }}>{tray}{target}{ringArt}</div>
          {ringText}
          {steps}
          <div className="floor over" style={{ transform: MATRIX }}>{ways}{travellers}</div>
          {gate}
        </> : <>{ground}{tray}{target}{ways}{ringArt}{gate}{travellers}{ringText}{steps}</>}
      </div>
    </div>
  )
}

export function MiniMap({ board, cam }: { board: Board; cam: Camera }) {
  const tilted = isTilted(board), leant = (p: Point) => (tilted ? lay(p) : p), places = useMemo(() => placesOf(board), [board.nodes, board.edges, board.tracks, board.loops, tilted]), rings = useMemo(() => layoutPlan(board).rings, [places])
  const b = useMemo(() => frameOf(board), [places]), seen = useRef<SVGRectElement>(null)
  useEffect(() => {
    const draw = () => {
      const { x, y, k } = cam.view, w = cam.width / k, h = cam.height / k, el = seen.current
      if (el) { el.setAttribute('x', String(x - w / 2)); el.setAttribute('y', String(y - h / 2)); el.setAttribute('width', String(w)); el.setAttribute('height', String(h)) }
    }
    const off = cam.on(draw); draw()
    return () => { off() }
  }, [cam])
  const go = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return
    const m = e.currentTarget.getScreenCTM(); if (!m) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    cam.stop(); cam.touched = true; cam.set({ x: p.x, y: p.y })
  }
  return (
    <svg className="minimap" viewBox={`${b.x - 60} ${b.y - 60} ${b.w + 120} ${b.h + 120}`} onPointerDown={go} onPointerMove={go} aria-hidden="true" data-still>
      {rings.map(g => <circle key={g.loop.id} cx={g.col * COL} cy={g.row * rowOf(board)} r={g.r} {...(tilted ? { transform: 'matrix(1 .5 -1 .5 0 0)' } : {})} fill="none" stroke={colorOf(board, g.loop)} strokeWidth="16" />)}
      {board.edges.filter(e => !loopOf(board, e.from)?.steps.includes(e.to)).map(e => { const mid = (id: string) => { const g = rings.find(x => x.loop.steps.includes(id)); return g ? { ...leant({ x: g.col * COL, y: g.row * rowOf(board) }), r: tilted ? 0 : g.r } : { ...places.get(id)!, r: 0 } }, p = mid(e.from), q = mid(e.to), way = q.x >= p.x ? 1 : -1, a = { x: p.x + way * p.r, y: p.y }, c = { x: q.x - way * q.r, y: q.y }; return <path key={e.id} d={`M${a.x} ${a.y}L${c.x} ${c.y}`} stroke={board.tracks.find(t => t.id === (e.track ?? board.nodes.find(n => n.id === e.to)?.track))?.color ?? 'var(--muted)'} strokeWidth="14" /> })}
      {board.nodes.map(n => { const p = places.get(n.id)!; return <circle key={n.id} cx={p.x} cy={p.y} r={n.type === 'milestone' ? 34 : 24} fill={`var(--state-${n.state})`} stroke="var(--ink)" strokeWidth="7" /> })}
      <rect ref={seen} className="seen" rx="20" />
    </svg>
  )
}
