import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { layoutParts, rounded, type Point } from '../../shared/layout'
import type { MapScene as Data, SceneStep } from '../../shared/types'
import { Camera, steer, type Inset } from '../camera'
import { Icon, PartPicture, STATE_ICON } from '../ui/icons'
import { useWords } from '../strings'
import { drawn } from '../views/World'

const PC = 244, PR = 178
/** Lines leave and reach a part at its picture, and bend once in the gap between columns. */
function path(a: Point, b: Point): string {
  const s = 52, flat = Math.abs(a.y - b.y) < 4
  if (Math.abs(a.x - b.x) < 60) { const d = Math.sign(b.y - a.y) || 1; return d > 0 ? `M${a.x} ${a.y + 86} L${b.x} ${b.y - 40}` : `M${a.x} ${a.y - 40} L${b.x} ${b.y + 86}` }
  const dir = Math.sign(b.x - a.x), p = { x: a.x + dir * s, y: a.y }, q = { x: b.x - dir * s, y: b.y }
  if (flat) return `M${p.x} ${p.y} L${q.x} ${q.y}`
  const m = q.x - dir * (PC / 2 - s)
  return rounded([p, { x: m, y: p.y }, { x: m, y: q.y }, q], 22)
}

export function MapScene({ scene, step, inset, onOpen, onPick, picked }: { scene: Data; step: SceneStep | undefined; inset: Inset; onOpen: (scene: string, at: Point) => void; onPick: (id: string) => void; picked?: string | undefined }) {
  const host = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null)
  const cam = useMemo(() => new Camera(0.3, 2.4), [scene.id])
  const t = useWords()
  const at = useMemo(() => new Map([...layoutParts(scene)].map(([id, c]) => [id, { x: c.col * PC, y: c.row * PR }])), [scene])
  const lines = useMemo(() => scene.links.map(l => ({ ...l, d: path(at.get(l.from)!, at.get(l.to)!), a: at.get(l.from)!, b: at.get(l.to)! })), [scene, at])
  const box = useMemo(() => {
    const p = [...at.values()], x0 = Math.min(...p.map(q => q.x)) - 105, y0 = Math.min(...p.map(q => q.y)) - 60
    return { x: x0, y: y0, w: Math.max(...p.map(q => q.x)) + 105 - x0, h: Math.max(...p.map(q => q.y)) + 108 - y0 }
  }, [at])
  const zones = useMemo(() => (scene.groups ?? []).flatMap(g => {
    const p = scene.parts.filter(x => x.group === g.id).map(x => at.get(x.id)!)
    if (!p.length) return []
    const x = Math.min(...p.map(q => q.x)) - 104, y = Math.min(...p.map(q => q.y)) - 66
    return [{ ...g, x, y, w: Math.max(...p.map(q => q.x)) + 104 - x, h: Math.max(...p.map(q => q.y)) + 100 - y }]
  }), [scene, at])

  useLayoutEffect(() => {
    const el = host.current!
    const draw = () => { world.current!.style.transform = cam.transform() }
    const off = cam.on(draw), away = steer(el, cam)
    const size = () => { cam.resize(el.clientWidth, el.clientHeight); if (!cam.touched) cam.set(cam.frame(box, inset, 1.35)) }
    const ro = new ResizeObserver(size)
    ro.observe(el); size()
    return () => { off(); away(); ro.disconnect() }
  }, [cam, box, inset.left, inset.right, inset.top, inset.bottom])

  // With a step on show, the view leans toward its parts without losing the rest.
  useEffect(() => {
    const p = (step?.focus ?? []).map(id => at.get(id)).filter((q): q is Point => !!q)
    if (!p.length) { if (step) void cam.fly(cam.frame(box, inset, 1.35)); return }
    const whole = cam.frame(box, inset, 1.35)
    // A map that is readable as a whole stays put: light alone shows where to look.
    if (whole.k >= 0.6) { void cam.fly(whole); return }
    const x0 = Math.min(...p.map(q => q.x)) - 130, y0 = Math.min(...p.map(q => q.y)) - 90
    const near = cam.frame({ x: x0, y: y0, w: Math.max(...p.map(q => q.x)) + 130 - x0, h: Math.max(...p.map(q => q.y)) + 140 - y0 }, inset, whole.k * 1.22)
    void cam.fly({ k: Math.min(near.k, whole.k * 1.22), x: (near.x + whole.x) / 2, y: (near.y + whole.y) / 2 })
  }, [step, cam])

  const lit = step && (step.focus?.length || step.send?.length) ? new Set([...(step.focus ?? []), ...(step.send ?? []).flatMap(id => { const l = lines.find(x => x.id === id); return l ? [l.from, l.to] : [] })]) : null
  const sent = step?.send ?? []
  return (
    <div ref={host} className="mapscene">
      <div ref={world} className="world">
        {zones.map(z => <div key={z.id} className="zone" style={{ left: z.x, top: z.y, width: z.w, height: z.h }}><span>{z.title}</span></div>)}
        <svg className="lines" width="1" height="1">
          {lines.map(l => {
            const on = sent.includes(l.id) || (scene.kind === 'flow' && !step)
            return <path key={l.id} d={l.d} className={`link ${l.kind ?? 'call'} ${on ? 'on' : lit ? 'dim' : ''}`} />
          })}
        </svg>
        {lines.map(l => {
          const i = sent.indexOf(l.id), on = i >= 0 || (scene.kind === 'flow' && !step)
          return on ? <i key={`${step?.title}-${l.id}`} className={`parcel ${l.kind ?? 'call'}`} style={{ offsetPath: `path('${l.d}')`, animationDelay: `${Math.max(0, i) * 0.5}s`, animationDuration: `${Math.max(1, sent.length) * 0.5 + 1.9}s` }} /> : null
        })}
        {lines.map(l => l.label && (() => {
          const same = Math.abs(l.a.y - l.b.y) < 4, up = Math.abs(l.a.x - l.b.x) < 60
          const x = up ? l.a.x : same ? (l.a.x + l.b.x) / 2 : l.b.x - Math.sign(l.b.x - l.a.x) * (PC / 2), y = up ? (l.a.y + l.b.y + 46) / 2 : same ? l.a.y - 15 : (l.a.y + l.b.y) / 2
          return <span key={l.id} className={`linklabel ${lit && !sent.includes(l.id) ? 'dim' : ''}`} style={{ left: x, top: y }}>{l.label}</span>
        })())}
        {scene.parts.map(p => {
          const q = at.get(p.id)!
          return (
            <div key={p.id} className={`part ${lit ? (lit.has(p.id) ? 'lit' : 'dim') : ''} ${picked === p.id ? 'picked' : ''}`} data-target={`${scene.id}:${p.id}`} style={{ left: q.x, top: q.y }}>
              <button className="partbutton" onClick={e => { if (p.scene) { const r = e.currentTarget.getBoundingClientRect(); onOpen(p.scene, { x: r.x + r.width / 2, y: r.y + r.height / 2 }) } else onPick(p.id) }}>
                {p.picture ? <img className="partpic" alt="" draggable={false} src={drawn(p.picture)} /> : <PartPicture kind={p.kind} />}
                <span className="parttitle" data-fit data-solid={p.id}>{p.title}</span>
                {p.scene && <span className="within"><Icon name="inside" size={13} />{t.openScene}</span>}
                {p.state && <span className="partstate" data-state={p.state} title={t.states[p.state]}><Icon name={STATE_ICON[p.state]} size={12} /></span>}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
