import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { COL, ROW, layoutNodes, route, rowOf, thread, way, type Point, type Site } from '../../shared/layout'
import type { Board, BoardNode } from '../../shared/types'
import { steer, type Box, type Camera } from '../camera'
import { Icon, STATE_ICON, type IconName } from '../ui/icons'
import { useWords } from '../strings'

export function placesOf(board: Board): Map<string, Point> {
  return new Map([...layoutNodes(board)].map(([id, c]) => [id, { x: c.col * COL, y: c.row * rowOf(board) }]))
}
export function boxOf(points: Point[]): Box {
  if (!points.length) return { x: -200, y: -120, w: 400, h: 240 }
  const x0 = Math.min(...points.map(p => p.x)) - 110, y0 = Math.min(...points.map(p => p.y)) - 50
  return { x: x0, y: y0, w: Math.max(...points.map(p => p.x)) + 110 - x0, h: Math.max(...points.map(p => p.y)) + 100 - y0 }
}

const TYPE_ICON: Partial<Record<BoardNode['type'], IconName>> = { decision: 'fork', question: 'question', finding: 'spark', output: 'box', milestone: 'flag' }

export const drawn = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

/** A step with a drawing of its own: the drawing says what it is, the badge how it stands. */
function Picture({ node, svg }: { node: BoardNode; svg: string }) {
  return (
    <span className="mark pictured" aria-hidden="true">
      <img className="picture" alt="" draggable={false} src={drawn(svg)} />
      <span className="badge">{node.state === 'working' && <i className="breath" />}<Icon name={node.state === 'planned' ? TYPE_ICON[node.type] ?? 'dot' : STATE_ICON[node.state]} size={16} /></span>
    </span>
  )
}

/** The mark of a node: its outline says what it is, its ring and icon say how it stands. */
function Mark({ node }: { node: BoardNode }) {
  const big = node.type === 'milestone', r = big ? 28 : 21, size = 80, c = size / 2, len = 2 * Math.PI * r
  const icon: IconName = node.state === 'planned' ? TYPE_ICON[node.type] ?? 'dot' : STATE_ICON[node.state]
  const shape = (rad: number, props: React.SVGProps<SVGPathElement>) => {
    if (node.type === 'decision') return <path d={`M${c} ${c - rad * 1.24}L${c + rad * 1.24} ${c}L${c} ${c + rad * 1.24}L${c - rad * 1.24} ${c}Z`} strokeLinejoin="round" {...props} />
    if (node.type === 'question' || node.type === 'output') return <path d={`M${c - rad + 7} ${c - rad}h${2 * rad - 14}a7 7 0 0 1 7 7v${2 * rad - 14}a7 7 0 0 1-7 7h-${2 * rad - 14}a7 7 0 0 1-7-7v-${2 * rad - 14}a7 7 0 0 1 7-7z`} {...props} />
    return <path d={`M${c} ${c - rad}a${rad} ${rad} 0 1 1-.01 0z`} {...props} />
  }
  return (
    <span className="mark" aria-hidden="true">
      {node.state === 'working' && <i className="breath" />}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {big && shape(r + 7, { className: 'halo' })}
        {shape(r, { className: 'base' })}
        {node.state === 'working' && <circle className="arc" cx={c} cy={c} r={r} strokeDasharray={`${Math.max(0.12, node.progress ?? 0.25) * len} ${len}`} />}
      </svg>
      <em><Icon name={icon} size={big ? 27 : 22} /></em>
    </span>
  )
}

export function World({ board, cam, from = 0, selected, highlight, onSelect, onOpen, fade }: {
  board: Board; cam: Camera; /** The side a turned page comes in from: 1 right, -1 left, 0 it was simply there. */ from?: number; selected?: string | undefined; highlight: string[]; onSelect: (id: string) => void; onOpen: (id: string, at: Point) => void; fade: boolean
}) {
  const host = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null)
  const t = useWords()
  const places = useMemo(() => placesOf(board), [board.nodes, board.edges, board.tracks])
  const { look } = board
  const color = (track?: string) => board.tracks.find(x => x.id === track)?.color ?? look.palette.accent
  const byId = new Map(board.nodes.map(n => [n.id, n]))
  const lines = useMemo(() => {
    const title = (n: BoardNode) => (n.title.length > 18 ? 2 : 1)
    const all = board.nodes.map(n => [n.id, { ...places.get(n.id)!, picture: !!n.picture, big: n.type === 'milestone', lines: title(n) }] as const)
    const drawings = board.nodes.some(n => n.picture)
    const sites = new Map<string, Site>(all)
    return board.edges.flatMap(e => {
      const a = sites.get(e.from), b = sites.get(e.to)
      if (!a || !b) return []
      const others = all.filter(([id]) => id !== e.from && id !== e.to).map(([, p]) => p)
      return [{ ...e, d: look.edge === 'transit' && !drawings ? route(a, b, others) : look.edge === 'thread' ? thread(a, b) : way(a, b, others, look.edge === 'transit' ? 'rails' : look.edge).d }]
    })
  }, [board.nodes, board.edges, places, look.edge])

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
        <svg className={`lines ${look.edge === 'thread' ? 'over' : ''}`} width="1" height="1">
          {lines.map(e => {
            const to = byId.get(e.to)!, from = byId.get(e.from)!
            const past = from.state === 'done' && ['done', 'working', 'waiting', 'failed'].includes(to.state)
            return <g key={e.id} data-from={e.from} data-to={e.to} className={`${look.edge} ${past ? 'past' : 'ahead'} ${lit && !(lit.has(e.from) && lit.has(e.to)) ? 'dim' : ''}`} style={{ color: color(e.track ?? to.track) }}><path className="bed" d={e.d} /><path className="rail" d={e.d} /></g>
          })}
        </svg>
        {look.traveller !== 'none' && !fade && lines.filter(e => byId.get(e.to)!.state === 'working').map(e => (
          <i key={e.id} className={`traveller ${look.traveller}`} style={{ offsetPath: `path('${e.d}')`, color: color(e.track ?? byId.get(e.to)!.track), animationDuration: `${7 * (look.pace ?? 1)}s` }} />
        ))}
        {board.nodes.map(n => {
          const p = places.get(n.id)!
          return (
            <div key={n.id} data-node={n.id} data-target={n.id} data-state={n.state} data-type={n.type} className={`node ${selected === n.id ? 'selected' : ''} ${lit ? (lit.has(n.id) ? 'lit' : 'dim') : ''}`} style={{ left: p.x, top: p.y, '--track': color(n.track) } as React.CSSProperties}>
              <button className="nodebutton" tabIndex={fade ? -1 : 0} aria-label={`${n.title}. ${t.states[n.state]}`} onClick={() => onSelect(n.id)} onDoubleClick={e => { if (n.scene && board.scenes[n.scene]) onOpen(n.id, { x: e.clientX, y: e.clientY }) }}>
                {n.picture ? <Picture node={n} svg={n.picture} /> : <Mark node={n} />}
                <span className="plate">
                  <b data-fit>{n.title}</b>
                  <small>{t.states[n.state]}{n.by && n.state === 'working' ? `, ${n.by}` : ''}</small>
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
  const places = useMemo(() => placesOf(board), [board.nodes, board.edges, board.tracks])
  const b = boxOf([...places.values()]), seen = useRef<SVGRectElement>(null)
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
      {board.edges.map(e => { const a = places.get(e.from), c = places.get(e.to); return a && c && <path key={e.id} d={`M${a.x} ${a.y}L${c.x} ${c.y}`} stroke={board.tracks.find(t => t.id === (e.track ?? board.nodes.find(n => n.id === e.to)?.track))?.color ?? 'var(--muted)'} strokeWidth="14" /> })}
      {board.nodes.map(n => { const p = places.get(n.id)!; return <circle key={n.id} cx={p.x} cy={p.y} r={n.type === 'milestone' ? 34 : 24} fill={`var(--state-${n.state})`} stroke="var(--ink)" strokeWidth="7" /> })}
      <rect ref={seen} className="seen" rx="20" />
    </svg>
  )
}
