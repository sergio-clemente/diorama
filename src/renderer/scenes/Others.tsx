import { scale } from '../../shared/layout'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChartScene, CompareScene, HandmadeScene, MockupScene, SceneStep, SequenceScene, TimelineScene, TreeItem, TreeScene } from '../../shared/types'
import { Icon, PartPicture, STATE_ICON } from '../ui/icons'
import { isShared } from '../bridge'
import { useWords } from '../strings'

export function Sequence({ scene, step, index }: { scene: SequenceScene; step: SceneStep | undefined; index: number }) {
  // Without a step everything shows; a step shows what has been said up to it and lights its own messages.
  const steps = scene.steps ?? []
  const upTo = step ? Math.max(0, ...steps.slice(0, index + 1).flatMap(s => (s.send ?? []).map(id => scene.messages.findIndex(m => m.id === id)))) : scene.messages.length - 1
  const col = 100 / scene.actors.length
  const x = (id: string) => (scene.actors.findIndex(a => a.id === id) + 0.5) * col
  return (
    <div className="sheet sequence" data-scroll>
      <div className="actors">{scene.actors.map(a => <div key={a.id} className="actor" style={{ width: `${col}%` }}><PartPicture kind={a.kind ?? 'service'} /><b data-fit>{a.title}</b></div>)}</div>
      <div className="talk">
        {scene.actors.map(a => <i key={a.id} className="life" style={{ left: `${x(a.id)}%` }} />)}
        {scene.messages.map((m, i) => {
          const [a, b] = [x(m.from), x(m.to)], self = m.from === m.to
          return (
            <div key={m.id} className={`msg ${m.kind ?? 'call'} ${i > upTo ? 'later' : ''} ${step?.send?.includes(m.id) ? 'on' : ''} ${b < a ? 'back' : ''}`} data-target={`${scene.id}:${m.id}`} style={{ marginLeft: `${Math.min(a, b)}%`, width: self ? `${col * 0.6}%` : `${Math.abs(b - a)}%` }}>
              <span title={m.text}>{m.label}</span><i />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Branch({ item, focus }: { item: TreeItem; focus: Set<string> }) {
  const [open, setOpen] = useState(true)
  const kids = item.children?.length
  return (
    <li className={focus.size ? (focus.has(item.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')) ? 'lit' : 'dim') : ''}>
      <button className="leaf" onClick={() => setOpen(!open)} disabled={!kids} aria-expanded={kids ? open : undefined}>
        <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true">{kids ? <path d="M1 3.500A1.500 1.500 0 0 1 2.500 2H8l2 2.500h7.500A1.500 1.500 0 0 1 19 6v8.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 1 14.500z" fill="var(--part)" /> : <path d="M4 1h8l4 4v12H4z" fill="var(--ink)" opacity=".75" />}</svg>
        <b>{item.name}</b>{item.state && <em data-state={item.state}><Icon name={STATE_ICON[item.state]} size={11} /></em>}{item.text && <span>{item.text}</span>}
      </button>
      {kids && open ? <ul>{item.children!.map((c, i) => <Branch key={i} item={c} focus={focus} />)}</ul> : null}
    </li>
  )
}
export const Tree = ({ scene, step }: { scene: TreeScene; step: SceneStep | undefined }) => <div className="sheet tree" data-scroll><ul><Branch item={scene.root} focus={new Set(step?.focus)} /></ul></div>

/** Two states of one thing under a divider the reader drags. */
export function Compare({ scene }: { scene: CompareScene }) {
  const [at, setAt] = useState(50)
  const side = (s: CompareScene['before'], c: string) => <div className={`side ${c}`}><h3>{s.title}</h3><ul>{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul></div>
  return (
    <div className="sheet compare">
      {side(scene.before, 'was')}
      <div className="now" style={{ clipPath: `inset(0 0 0 ${at}%)` }}>{side(scene.after, 'is')}</div>
      <i className="divider" style={{ left: `${at}%` }}><Icon name="left" size={14} /><Icon name="right" size={14} /></i>
      <input type="range" min="4" max="96" value={at} onChange={e => setAt(Number(e.target.value))} aria-label={`${scene.before.title} / ${scene.after.title}`} />
    </div>
  )
}

export function Bars({ scene, step }: { scene: TimelineScene; step: SceneStep | undefined }) {
  const min = Math.min(...scene.bars.map(b => b.start)), max = Math.max(...scene.bars.map(b => b.end)), span = Math.max(1, max - min)
  const ticks = scale(min, max, scene.clock)
  return (
    <div className="sheet bars" data-scroll>
      {scene.bars.map((b, i) => <div key={b.id} className={`barrow ${step?.focus?.length ? (step.focus.includes(b.id) ? 'lit' : 'dim') : ''}`} data-target={`${scene.id}:${b.id}`}><b data-fit>{b.title}</b><div className="lane"><i style={{ left: `${((b.start - min) / span) * 100}%`, width: `${Math.max(1.5, ((b.end - b.start) / span) * 100)}%`, animationDelay: `${i * 45}ms` }} title={b.text} /></div></div>)}
      <div className="barrow axis"><b>{scene.unit}</b><div className="lane">{ticks.map(v => <span key={v} style={{ left: `${((v - min) / span) * 100}%` }}>{scene.clock ? `${((v % 24) + 24) % 24}:00` : v}</span>)}</div></div>
    </div>
  )
}

export function Mockup({ scene, step }: { scene: MockupScene; step: SceneStep | undefined }) {
  const focus = step?.focus ?? []
  return (
    <div className={`mock ${scene.frame}`}>
      <div className="screen" data-scroll>
        {scene.blocks.map(b => (
          <div key={b.id} className={`block ${b.kind} ${focus.length ? (focus.includes(b.id ?? '') ? 'lit' : 'dim') : ''}`} data-target={`${scene.id}:${b.id}`} title={b.note}>
            {b.kind === 'list' || b.kind === 'tabs' || b.kind === 'row' ? (b.items ?? []).map((i, k) => <span key={k}>{i}</span>)
              : b.kind === 'map' ? <svg viewBox="0 0 300 140" preserveAspectRatio="xMidYMid slice"><path d="M0 100L90 70 160 96 300 40M60 0l40 140M210 0l-30 140" stroke="var(--surface)" strokeWidth="9" fill="none" /><path d="M36 120L88 72 160 96 236 64" stroke="var(--accent)" strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="236" cy="64" r="9" fill="var(--accent)" /></svg>
              : b.label}
          </div>
        ))}
      </div>
    </div>
  )
}

export function Chart({ scene }: { scene: ChartScene }) {
  const [hover, setHover] = useState<number>()
  const most = Math.max(1, ...scene.series.flatMap(s => s.values)), W = 900, H = 380
  // Four even steps of a round number, so the axis reads 0, 100, 200…
  const rough = most / 4, ten = 10 ** Math.floor(Math.log10(rough)), top = ([1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find(x => x * ten >= rough) ?? 10) * ten * 4
  const color = (i: number) => scene.series[i]!.color ?? ['var(--accent)', 'var(--part)', 'var(--ink)', 'var(--muted)', 'var(--state-waiting)'][i]
  const slot = W / scene.labels.length
  return (
    <div className="sheet chart">
      <div className="legendrow">{scene.series.map((s, i) => <span key={s.name}><i style={{ background: color(i) }} />{s.name}{hover !== undefined && <b>{s.values[hover]}{scene.unit ? ` ${scene.unit}` : ''}</b>}</span>)}</div>
      <svg viewBox={`-50 -10 ${W + 60} ${H + 46}`} onPointerLeave={() => setHover(undefined)}>
        {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}><path d={`M0 ${H - f * H}H${W}`} stroke="var(--ink)" opacity={f ? 0.12 : 0.5} /><text x="-10" y={H - f * H + 5} textAnchor="end">{Math.round(top * f * 10) / 10}</text></g>)}
        {scene.chart === 'bar' ? scene.series.map((s, i) => s.values.map((v, k) => { const w = (slot * 0.68) / scene.series.length; return <rect key={`${i}-${k}`} className="grow" x={k * slot + slot * 0.16 + i * w} width={w - 3} y={H - (v / top) * H} height={(v / top) * H} rx="3" fill={color(i)} opacity={hover === undefined || hover === k ? 1 : 0.4} /> }))
          : scene.series.map((s, i) => <g key={i}><path d={s.values.map((v, k) => `${k ? 'L' : 'M'}${(k + 0.5) * slot} ${H - (v / top) * H}`).join('')} stroke={color(i)} strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className="trace" />{hover !== undefined && <circle cx={(hover + 0.5) * slot} cy={H - ((s.values[hover] ?? 0) / top) * H} r="7" fill={color(i)} />}</g>)}
        {scene.labels.map((l, k) => <g key={k}><text x={(k + 0.5) * slot} y={H + 26} textAnchor="middle">{l}</text><rect x={k * slot} y="0" width={slot} height={H} fill="transparent" onPointerEnter={() => setHover(k)} /></g>)}
      </svg>
    </div>
  )
}

/** The agent's own page in a sealed frame: scripts run, but nothing outside it can be reached. */
export function Sealed({ src, html, title, step, onProblem }: { src?: string; /** The whole document, in a page saved for others. */ html?: string; title: string; step?: number; onProblem?: (text: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const t = useWords()
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return
      const d = e.data as { diorama?: string; text?: string }
      if (d?.diorama === 'ready') {
        const css = getComputedStyle(frame.current!)
        const vars = Object.fromEntries(['--surface', '--ink', '--muted', '--on-sky', '--accent', '--part', '--display', '--body', '--corner'].map(k => [k, css.getPropertyValue(k)]))
        frame.current!.contentWindow!.postMessage({ diorama: 'look', vars }, '*')
        setReady(true)
      }
      if (d?.diorama === 'error') onProblem?.(String(d.text).slice(0, 300))
    }
    addEventListener('message', hear)
    return () => removeEventListener('message', hear)
  }, [onProblem])
  useEffect(() => { if (ready && step !== undefined) frame.current?.contentWindow?.postMessage({ diorama: 'step', step }, '*') }, [ready, step])
  return <iframe ref={frame} className={`sealed ${ready ? 'ready' : ''}`} data-ready={ready} sandbox="allow-scripts" {...(html === undefined ? { src } : { srcDoc: html })} title={title || t.openScene} />
}
export const Handmade = ({ scene, board, index, onProblem }: { scene: HandmadeScene; board: string; index: number; onProblem: ((t: string) => void) | undefined }) =>
  <Sealed {...(isShared ? { html: scene.html } : {})} src={`diorama://scene/${board}/s/${scene.id}?v=${useMemo(() => scene.html.length + scene.html.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), [scene.html])}`} title={scene.title} step={index} {...(onProblem ? { onProblem } : {})} />

/** Runs once the element is in place, before it is seen. */
export function useArrive(ref: React.RefObject<HTMLElement | null>, from: { x: number; y: number } | undefined, still: boolean) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || still) return
    const r = el.getBoundingClientRect(), p = from ?? { x: r.width / 2, y: r.height / 2 }
    el.style.transformOrigin = `${p.x - r.x}px ${p.y - r.y}px`
    const a = el.animate([{ transform: 'scale(0.35)', opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0)', offset: 0.6 }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' }], { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    return () => a.cancel()
  }, [])
}
