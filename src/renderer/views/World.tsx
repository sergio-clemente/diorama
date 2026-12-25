import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fits } from '../../shared/edit'
import { COL, PIN, ROW, anglesOf, layoutNodes, layoutPlan, looseOf, ringRect, route, rowOf, thread, way, type Point, type Ring, type Site } from '../../shared/layout'
import { isBegun, isLate, loopOf, reached } from '../../shared/loops'
import type { Board, BoardEdge, BoardNode } from '../../shared/types'
import { steer, type Box, type Camera } from '../camera'
import { Icon, STATE_ICON, type IconName } from '../ui/icons'
import { useWords, whenText } from '../strings'
import { Gate, RingArt, RingWords, arc, colorOf, ringStyle } from './Ring'

export function placesOf(board: Board): Map<string, Point> {
  return new Map([...layoutNodes(board)].map(([id, c]) => [id, { x: c.col * COL, y: c.row * rowOf(board) }]))
}
export function boxOf(points: Point[]): Box {
  if (!points.length) return { x: -200, y: -120, w: 400, h: 240 }
  const x0 = Math.min(...points.map(p => p.x)) - 110, y0 = Math.min(...points.map(p => p.y)) - 50
  return { x: x0, y: y0, w: Math.max(...points.map(p => p.x)) + 110 - x0, h: Math.max(...points.map(p => p.y)) + 100 - y0 }
}

/** The whole plan, with the rings and all their titles. */
export function frameOf(board: Board): Box {
  const { cells, rings } = layoutPlan(board), row = rowOf(board), b = boxOf([...cells.values()].map(c => ({ x: c.col * COL, y: c.row * row })))
  if (!rings.length) return b
  const all = rings.map(g => ringRect(g, row, board.nodes.some(n => n.picture))), x = Math.min(b.x, ...all.map(r => r.x0 - 14)), y = Math.min(b.y, ...all.map(r => r.y0 - 14))
  return { x, y, w: Math.max(b.x + b.w, ...all.map(r => r.x1 + 14)) - x, h: Math.max(b.y + b.h, ...all.map(r => r.y1 + 14)) - y }
}
export function ringBox(board: Board, id: string): Box | undefined {
  const g = layoutPlan(board).rings.find(x => x.loop.id === id), r = g && ringRect(g, rowOf(board), board.nodes.some(n => n.picture))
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
export function linesOf(board: Board, places: Map<string, Point>, rings: Ring[] = layoutPlan(board).rings): (BoardEdge & { d: string; past: boolean; /** Where a way out leaves its ring, and how far on it is clear of the titles. */ from0?: Point; dir?: number; clear?: number })[] {
  const { look } = board, row = rowOf(board), byId = new Map(board.nodes.map(n => [n.id, n]))
  const ringOf = (id: string) => rings.find(g => g.loop.steps.includes(id)), mid = (g: Ring): Point => ({ x: g.col * COL, y: g.row * row })
  const title = (n: BoardNode) => (n.title.length > 18 ? 2 : 1)
  const all = board.nodes.map(n => [n.id, { ...places.get(n.id)!, picture: !!n.picture, big: n.type === 'milestone', lines: title(n) }] as const)
  const drawings = board.nodes.some(n => n.picture)
  const sites = new Map<string, Site>(all)
  return board.edges.flatMap(e => {
    const g = ringOf(e.from), h = ringOf(e.to), one = sites.get(e.from), two = sites.get(e.to)
    if (!one || !two || (g && g === h)) return []
    const from = byId.get(e.from)!, to = byId.get(e.to)!, begun = ['done', 'working', 'waiting', 'failed'].includes(to.state)
    const past = (g ? !!g.loop.done : from.state === 'done') && (h ? isBegun(board, h.loop) : begun)
    // A ring is met at its left or its right, where no step stands.
    const [p, q] = [g ? mid(g) : one, h ? mid(h) : two], dir = q.x >= p.x ? 1 : -1, pin = look.edge === 'thread' ? PIN : 0
    const a: Site = g ? { x: p.x + dir * g.r, y: p.y + pin, dot: true } : one, b: Site = h ? { x: q.x - dir * h.r, y: q.y + pin, dot: true } : two
    const others = [...all.filter(([id]) => id !== e.from && id !== e.to).map(([, p]) => p), ...rings.filter(x => x !== g && x !== h).map<Site>(x => { const m = mid(x); return { ...m, room: { x0: m.x - x.r - 20, x1: m.x + x.r + 20, y0: m.y - x.r - 20, y1: m.y + x.r + 20 } } })]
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

const NONE: ReadonlyMap<string, string> = new Map(), NOBODY: ReadonlySet<string> = new Set()
export function World({ board, cam, from = 0, selected, highlight, fresh = NOBODY, doubts = NONE, onPlace, onNoRoom, onSelect, onLoop, onOpen, fade }: {
  /** The middle of a ring was pressed. */ onLoop?: (id: string) => void
  /** Steps with news since the person last looked. */ fresh?: ReadonlySet<string>
  /** What to say of a step whose state may no longer be true. */ doubts?: ReadonlyMap<string, string>
  /** While the person arranges the map: a step was put somewhere. */ onPlace?: ((id: string, at: { col: number; row: number }) => void) | undefined; onNoRoom?: () => void
  board: Board; cam: Camera; /** The side a turned page comes in from: 1 right, -1 left, 0 it was simply there. */ from?: number; selected?: string | undefined; highlight: string[]; onSelect: (id: string) => void; onOpen: (id: string, at: Point) => void; fade: boolean
}) {
  const host = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null)
  const t = useWords()
  const plan = useMemo(() => layoutPlan(board), [board.nodes, board.edges, board.tracks, board.loops]), settled = useMemo(() => placesOf(board), [plan])
  const { look } = board, row = rowOf(board)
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
      const k = cam.view.k, p = { x: start.x + (m.clientX - x0) / k, y: start.y + (m.clientY - y0) / k }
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
    const draw = () => { world.current!.style.transform = cam.transform(); el.classList.toggle('far', cam.view.k < 0.5) }
    const off = cam.on(draw), away = steer(el, cam)
    const ro = new ResizeObserver(() => cam.resize(el.clientWidth, el.clientHeight))
    ro.observe(el); cam.resize(el.clientWidth, el.clientHeight); draw()
    return () => { off(); away(); ro.disconnect() }
  }, [cam])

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
  return (
    <div ref={host} className={`stagehost ${fade ? 'faded' : ''} ${from ? 'turned' : ''}`} style={{ '--from': from } as React.CSSProperties} aria-hidden={fade}>
      <div ref={world} className={`world nodes-${look.node}`}>
        {look.ground && <img className="ground" alt="" draggable={false} src={drawn(look.ground.svg)} style={{ left: look.ground.at.col * COL, top: look.ground.at.row * ROW, width: look.ground.size.cols * COL, height: look.ground.size.rows * ROW }} />}
        {loose.size > 0 && (() => { const b = boxOf([...loose].map(id => settled.get(id)!)); return <div className="tray" style={{ left: b.x - 6, top: b.y - 34, width: b.w + 12, height: b.h + 40 }}><span>{t.loose}</span></div> })()}
        {held?.down && <div className="target" data-ok={held.ok} style={{ left: held.to.col * COL, top: held.to.row * row }} />}
        <svg className={`lines ${look.edge === 'thread' ? 'over' : ''}`} width="1" height="1">
          {lines.map(e => {
            const to = byId.get(e.to)!, { past } = e
            return <g key={e.id} data-from={e.from} data-to={e.to} className={`${look.edge} ${past ? 'past' : 'ahead'} ${lit && !(lit.has(e.from) && lit.has(e.to)) ? 'dim' : ''}`} style={{ color: color(e.track ?? to.track) }}><path className="bed" d={e.d} /><path className="rail" d={e.d} /></g>
          })}
        </svg>
        {rings.map(g => {
          const c = colorOf(board, g.loop), dim = !!lit && !g.loop.steps.some(id => lit.has(id)), at = { x: g.col * COL, y: g.row * row }, i = reached(board, g.loop), id = g.loop.steps[i], angles = anglesOf(g.loop.steps.length)
          const moving = look.traveller !== 'none' && !fade && angles.length > 0 && id && byId.get(id)?.state === 'working' && !doubts.has(id)
          return <div key={g.loop.id} className={`ringhost ${dim ? 'dim' : ''}`}>
            <div className="ringat" style={{ left: at.x, top: at.y }}><RingArt board={board} ring={g} still={fade || g.loop.steps.some(s => doubts.has(s))} /></div>
            {moving && <i className={`traveller ${look.traveller}`} style={{ offsetPath: `path('${arc(g.r, i ? angles[i - 1]! : g.loop.past.length ? angles.at(-1)! : 180, angles[i]!, at)}')`, color: c, animationDuration: `${7 * (look.pace ?? 1)}s` }} />}
          </div>
        })}
        {gates.map(g => <Gate key={`${g.x} ${g.y}`} kind={ringStyle(look).gate} open={g.open} at={{ x: g.x + g.dir * g.clear, y: g.y }} dir={g.dir} />)}
        {look.traveller !== 'none' && !fade && lines.filter(e => byId.get(e.to)!.state === 'working' && !doubts.has(e.to) && !(loopOf(board, e.to)?.past.length)).map(e => (
          <i key={e.id} className={`traveller ${look.traveller}`} style={{ offsetPath: `path('${e.d}')`, color: color(e.track ?? byId.get(e.to)!.track), animationDuration: `${7 * (look.pace ?? 1)}s` }} />
        ))}
        {rings.map(g => <div key={g.loop.id} className={`ringat words ${lit && !g.loop.steps.some(id => lit.has(id)) ? 'dim' : ''}`} style={{ left: g.col * COL, top: g.row * row }}><i className="ringhook" data-target={g.loop.id} style={{ left: g.r - 4 }} /><RingWords board={board} ring={g} selected={selected === `loop:${g.loop.id}`} tab={fade ? -1 : 0} onSelect={() => onLoop?.(g.loop.id)} /></div>)}
        {board.nodes.map(n => {
          const p = places.get(n.id)!
          return (
            <div key={n.id} data-node={n.id} data-target={n.id} data-state={n.state} data-type={n.type} data-ring={!!loopOf(board, n.id) || undefined} data-doubt={doubts.has(n.id) || undefined} data-late={isLate(n, Date.now()) && !board.isExample || undefined} className={`node ${selected === n.id ? 'selected' : ''} ${fresh.has(n.id) ? 'fresh' : ''} ${held?.id === n.id ? 'held' : ''} ${lit ? (lit.has(n.id) ? 'lit' : 'dim') : ''}`} style={{ left: p.x, top: p.y, '--track': color(n.track) } as React.CSSProperties}>
              <button className="nodebutton" tabIndex={fade ? -1 : 0} aria-label={`${n.title}. ${doubts.get(n.id) ?? t.states[n.state]}`} onPointerDown={drag(n.id)} onKeyDown={nudge(n.id)} onClick={() => { if (!onPlace) onSelect(n.id) }} onDoubleClick={e => { if (!onPlace && n.scene && board.scenes[n.scene]) onOpen(n.id, { x: e.clientX, y: e.clientY }) }}>
                {n.picture ? <Picture node={n} svg={n.picture} still={doubts.has(n.id)} /> : <Mark node={n} still={doubts.has(n.id)} />}
                <span className="plate">
                  <b data-fit>{n.title}</b>
                  <small>{doubts.get(n.id) ?? <>{t.states[n.state]}{n.by && n.state === 'working' ? `, ${n.by}` : ''}{n.due !== undefined && n.state === 'planned' ? `, ${whenText(n.due, t.lang)}` : ''}</>}{!!n.results?.length && <span className="hasresults" title={t.results}><Icon name="picture" size={12} />{n.results.length}</span>}</small>
                </span>
              </button>
              {n.scene && board.scenes[n.scene] && <button className="peek" tabIndex={fade ? -1 : 0} title={t.openScene} aria-label={`${t.openScene}: ${n.title}`} onClick={() => { const r = host.current!.querySelector(`[data-node="${n.id}"] .mark`)!.getBoundingClientRect(); onOpen(n.id, { x: r.x + r.width / 2, y: r.y + r.height / 2 }) }}><Icon name="inside" size={15} /></button>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function MiniMap({ board, cam }: { board: Board; cam: Camera }) {
  const places = useMemo(() => placesOf(board), [board.nodes, board.edges, board.tracks, board.loops]), rings = useMemo(() => layoutPlan(board).rings, [places])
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
      {rings.map(g => <circle key={g.loop.id} cx={g.col * COL} cy={g.row * rowOf(board)} r={g.r} fill="none" stroke={colorOf(board, g.loop)} strokeWidth="16" />)}
      {board.edges.filter(e => !loopOf(board, e.from)?.steps.includes(e.to)).map(e => { const mid = (id: string) => { const g = rings.find(x => x.loop.steps.includes(id)); return g ? { x: g.col * COL, y: g.row * rowOf(board), r: g.r } : { ...places.get(id)!, r: 0 } }, p = mid(e.from), q = mid(e.to), way = q.x >= p.x ? 1 : -1, a = { x: p.x + way * p.r, y: p.y }, c = { x: q.x - way * q.r, y: q.y }; return <path key={e.id} d={`M${a.x} ${a.y}L${c.x} ${c.y}`} stroke={board.tracks.find(t => t.id === (e.track ?? board.nodes.find(n => n.id === e.to)?.track))?.color ?? 'var(--muted)'} strokeWidth="14" /> })}
      {board.nodes.map(n => { const p = places.get(n.id)!; return <circle key={n.id} cx={p.x} cy={p.y} r={n.type === 'milestone' ? 34 : 24} fill={`var(--state-${n.state})`} stroke="var(--ink)" strokeWidth="7" /> })}
      <rect ref={seen} className="seen" rx="20" />
    </svg>
  )
}
