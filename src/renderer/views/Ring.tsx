import type { CSSProperties } from 'react'
import { anglesOf, type Point, type Ring } from '../../shared/layout'
import { comingOf, isBegun, isSilent, reached, roundOf } from '../../shared/loops'
import type { Board, Look, Loop, Round, RingLook } from '../../shared/types'
import { useWords, whenText } from '../strings'
import { Icon } from '../ui/icons'

/** How this board draws its rings: what the look says, and for the rest what goes with its lines. */
export function ringStyle(look: Look): Required<Pick<RingLook, 'line' | 'marks' | 'tags' | 'gate'>> {
  const by = { transit: { line: 'rails', marks: 'arrows', tags: 'cards', gate: 'signal' }, curve: { line: 'road', marks: 'arrows', tags: 'cards', gate: 'barrier' }, thread: { line: 'thread', marks: 'arrows', tags: 'papers', gate: 'none' }, trail: { line: 'path', marks: 'footprints', tags: 'stones', gate: 'gate' } } as const
  const { line, marks, tags, gate } = { ...by[look.edge], ...look.ring }
  return { line, marks, tags, gate }
}
export const colorOf = (board: Board, l: Loop): string => { const track = board.nodes.find(n => n.id === l.steps[0])?.track; return board.tracks.find(t => t.id === track)?.color ?? board.look.palette.accent }

const on = (r: number, a: number): Point => ({ x: r * Math.cos((a * Math.PI) / 180), y: r * Math.sin((a * Math.PI) / 180) })
const f = (n: number) => n.toFixed(1)
/** Clockwise from one angle to another. */
export const arc = (r: number, a: number, b: number, at: Point = { x: 0, y: 0 }): string => {
  const sweep = (((b - a) % 360) + 360) % 360, p = on(r, a), q = on(r, b)
  return `M${f(at.x + p.x)} ${f(at.y + p.y)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${f(at.x + q.x)} ${f(at.y + q.y)}`
}
/** A line laid by hand is never quite round, and always the same. */
const wound = (r: number, seed: number, a = 0, b = 360): string => {
  let d = ''
  for (let x = a; x <= b; x += 5) { const p = on(r + Math.sin((x * Math.PI) / 60 + seed) * 2.6, x); d += `${d ? 'L' : 'M'}${f(p.x + Math.sin(seed) * 2)} ${f(p.y + Math.cos(seed) * 2)}` }
  return d
}

/** The rounds of a loop with a single step stand on its ring like beads: some that were, the one that is, some to come. */
export function beadsOf(board: Board, l: Loop): { round?: Round; at?: number | undefined; n: number; kind: 'past' | 'now' | 'coming' }[] {
  const slots = l.times && l.times <= 12 ? Math.max(3, l.times) : 7, now = roundOf(l), past = l.past.slice(-(l.done ? slots : l.times === slots ? slots - 1 : 4)), coming = comingOf(l, Infinity, slots)
  const beads: ReturnType<typeof beadsOf> = past.map(round => ({ round, n: round.n, kind: 'past' }))
  if (!l.done) for (let i = 0; beads.length < slots; i++) beads.push({ n: now + i, kind: i ? 'coming' : 'now', at: coming[i] })
  return beads
}

/** The ring: the way itself, closed. What of this round is behind is strong, what lies ahead is pale. */
export function RingArt({ board, ring, still }: { board: Board; ring: Ring; still: boolean }) {
  const { loop, r } = ring, { look } = board, style = ringStyle(look), color = colorOf(board, loop), t = useWords()
  const angles = anglesOf(loop.steps.length), one = !angles.length, at = reached(board, loop), beads = one ? beadsOf(board, loop) : []
  const now = beads.findIndex(b => b.kind === 'now'), beadAt = (i: number) => -90 + (360 / beads.length) * i
  const start = one ? -90 : 180, end = loop.done ? 360 : one ? beadAt(Math.max(0, now)) : at < 0 ? start : angles[at]!, whole = !!loop.done
  const working = !still && !whole && board.nodes.some(n => loop.steps.includes(n.id) && n.state === 'working')
  const pale = `color-mix(in srgb, ${color} 40%, var(--surface))`, gone = whole ? '' : end === start ? undefined : arc(r, start, end)
  const strong = (width: number) => gone === undefined ? null : whole ? <circle r={r} stroke={color} strokeWidth={width} /> : <path d={gone} stroke={color} strokeWidth={width} />
  const count = Math.round((2 * Math.PI * r) / (style.marks === 'footprints' ? 62 : 84))
  const chevron = style.line === 'rails' ? 'var(--ink)' : 'var(--surface)'
  // Pen strokes stand still, in the gaps between the steps.
  const gaps = angles.map((a, i) => { const b = angles[(i + 1) % angles.length]!; return a + ((((b - a) % 360) + 360) % 360) / 2 }).map(a => (Math.abs(Math.sin((a * Math.PI) / 180)) < 0.25 ? a + 17 : a))
  const windings = [...board.tracks.map(x => x.color).filter(c => c !== color), 'var(--muted)'], wound3 = loop.past.slice(-5)
  return <>
    {loop.art && <img className={`ringart ${loop.spin && working ? 'spin' : ''}`} alt="" draggable={false} src={`data:image/svg+xml;utf8,${encodeURIComponent(loop.art)}`} style={{ width: (r / 150) * 400, height: (r / 150) * 400 }} />}
    <svg className="loopring" width="1" height="1" aria-hidden="true">
      {!loop.art && <circle className="ringfloor" r={r} />}
      {style.line === 'road' && <><circle r={r} stroke="var(--surface)" strokeWidth="36" /><circle r={r} stroke={pale} strokeWidth="25" />{strong(25)}</>}
      {style.line === 'rails' && <><circle r={r} stroke="var(--ink)" strokeWidth="17" opacity=".42" transform="translate(0 3)" /><circle r={r} stroke={`color-mix(in srgb, ${color} 62%, var(--ink))`} strokeWidth="14" />{strong(14)}</>}
      {style.line === 'path' && <><circle r={r} stroke="var(--ink)" strokeWidth="36" opacity=".13" transform="translate(0 4)" /><circle r={r} stroke={`color-mix(in srgb, ${color} 14%, var(--surface))`} strokeWidth="34" />{strong(34)}</>}
      {style.line === 'thread' && <>{wound3.map((p, i) => <path key={p.n} d={wound(r - 7 * (i + 1), p.n)} stroke={windings[i % windings.length]} strokeWidth="3.2" />)}<path d={wound(r, 4)} stroke={color} strokeWidth="3" strokeDasharray={whole ? undefined : '9 9'} opacity=".8" />{gone !== undefined && <path d={whole ? wound(r, 4) : wound(r, 4, start, end < start ? end + 360 : end)} stroke={color} strokeWidth="4.4" />}</>}
      {style.marks !== 'none' && style.line === 'thread' && gaps.map(a => <path key={a} transform={`rotate(${a}) translate(${r - 3} 0) rotate(90)`} d="M-13 -18Q-2 -4 11 0Q-2 4 -13 18" stroke="var(--ink)" strokeWidth="3.6" />)}
      {style.marks !== 'none' && style.line !== 'thread' && style.line !== 'none' && <g className={working ? 'ringturn' : ''}>{Array.from({ length: count }, (_, i) => (360 / count) * i).map(a => <g key={a} transform={`rotate(${a}) translate(${r} 0) rotate(90)`}>
        {style.marks === 'footprints' ? <g fill="color-mix(in srgb, var(--ink) 38%, var(--surface))" opacity=".72"><ellipse cx="-6" cy="-7" rx="7.5" ry="4.4" /><ellipse cx="7" cy="7" rx="7.5" ry="4.4" /></g> : <path d={style.line === 'rails' ? 'M-3 -4.5L2.5 0L-3 4.5' : 'M-6 -8.5L4 0L-6 8.5'} stroke={chevron} strokeWidth={style.line === 'rails' ? 3 : 4.8} />}
      </g>)}</g>}
      {beads.map((b, i) => {
        const p = on(r, beadAt(i)), q = on(r + 38, beadAt(i)), state = b.kind === 'past' ? (b.round!.ok === false ? 'failed' : b.round!.ok ? 'done' : 'passed') : b.kind
        const label = loop.every || b.at !== undefined ? (b.kind === 'past' ? b.round!.at : b.at) : undefined
        return <g key={i} className="bead" data-kind={state} data-busy={working && b.kind === 'now'}>
          <circle cx={f(p.x)} cy={f(p.y)} r={b.kind === 'now' ? 23 : 19} />
          {state === 'done' && <path transform={`translate(${f(p.x)} ${f(p.y)})`} d="M-7 0L-2 5.5L8 -6" />}{state === 'failed' && <path transform={`translate(${f(p.x)} ${f(p.y)})`} d="M-6 -6L6 6M6 -6L-6 6" />}
          {b.kind === 'now' && <path transform={`translate(${f(p.x)} ${f(p.y)})`} d="M0 -9V0L6 4" />}
          <text x={f(q.x)} y={f(q.y + 5)} textAnchor="middle">{label ? whenText(label, t.lang, 'short') : b.n}</text>
        </g>
      })}
    </svg>
  </>
}

/** What stands in the way out: shut until the goal is met. */
export function Gate({ kind, open, at, dir }: { kind: RingLook['gate']; open: boolean; at: Point; dir: number }) {
  if (kind === 'none' || !kind) return null
  return (
    <svg className="loopring gate" width="1" height="1" aria-hidden="true" style={{ left: at.x, top: at.y, ...(dir < 0 ? { scale: '-1 1' } : {}) }}>
      {kind === 'signal' && <><path d="M0 6V-24" stroke="var(--surface)" strokeWidth="6" /><rect x="-14" y="-78" width="28" height="55" rx="11" fill="var(--ink)" stroke="var(--surface)" strokeWidth="4" /><circle cy="-62" r="7.5" fill={open ? 'color-mix(in srgb, var(--surface) 22%, var(--ink))' : 'var(--state-failed)'} /><circle cy="-39" r="7.5" fill={open ? 'var(--state-done)' : 'color-mix(in srgb, var(--surface) 22%, var(--ink))'} /></>}
      {kind === 'barrier' && <><path d="M0 30V-30" stroke="var(--ink)" strokeWidth="9" /><g transform={open ? 'translate(0 -30) rotate(-68)' : 'translate(0 -30) rotate(90)'}><path d="M0 0H60" stroke="var(--surface)" strokeWidth="16" /><path d="M3 0H58" stroke="var(--accent)" strokeWidth="16" strokeDasharray="11 11" strokeLinecap="butt" /></g><circle cy="-30" r="8" fill="var(--ink)" /></>}
      {kind === 'gate' && <><g transform={open ? 'skewX(-14) scale(.42 1)' : undefined} stroke="var(--accent)" strokeWidth="6.5" strokeLinecap="butt"><path d="M-10 -26H10M-10 0H10M-10 26H10M0 -32V32" /></g><path d="M0 -46V-34M0 34V46" stroke="var(--ink)" strokeWidth="12" /></>}
    </svg>
  )
}

/** In the middle: how often it has been round, what for, and how the last rounds went. */
export function RingWords({ board, ring, selected, onSelect, tab }: { board: Board; ring: Ring; selected: boolean; onSelect: () => void; tab: number }) {
  const { loop, r } = ring, t = useWords(), n = roundOf(loop), one = loop.steps.length < 2, tags = ringStyle(board.look).tags
  const filled = !!board.look.ring?.fill || !!board.look.ground, silent = !board.isExample && isSilent(board, loop, Date.now())
  const next = loop.done || loop.next === undefined || (isBegun(board, loop) && loop.steps.some(id => board.nodes.find(x => x.id === id)?.state !== 'planned')) ? undefined : silent ? `${t.noNewsSince} ${whenText(loop.next, t.lang)}` : `${t.upNext}: ${whenText(loop.next, t.lang)}`
  const goal = loop.done ? t.doneAfter(n) : loop.until ? t.until(loop.until) : loop.times ? t.ofTimes(loop.times) : loop.every
  const last = one ? [] : loop.past.slice(-3), more = loop.past.length - last.length
  return (
    <button className="ringwords" data-one={one} data-filled={filled} data-done={!!loop.done} tabIndex={tab} aria-pressed={selected} onClick={onSelect} style={{ maxWidth: one ? r * 1.45 : r * 1.62 } as CSSProperties}
      aria-label={`${loop.title ?? t.loop}. ${loop.word ?? t.round} ${n}. ${goal ?? ''}${next ? `. ${next}` : ''}`}>
      {!one && <><span className="ringword">{loop.word ?? t.round}</span><b className="ringnumber">{n}</b></>}
      <span className="ringgoal">{loop.done && <Icon name="check" size={18} />}{one && !loop.done ? loop.every ?? `${loop.word ?? t.round} ${n}${goal ? `, ${goal.charAt(0).toLowerCase()}${goal.slice(1)}` : ''}` : goal}</span>
      {next && <span className="ringnext" data-silent={silent}>{next}</span>}
      {last.length > 0 && <span className="ringtags" data-tags={tags}>{more > 0 && <i>+{more}</i>}{last.map(p => <span key={p.n} data-ok={p.ok}><b>{p.score ?? <Icon name={p.ok === false ? 'cross' : p.ok ? 'check' : 'dot'} size={16} />}</b><small>{loop.word ?? t.round} {p.n}</small></span>)}</span>}
    </button>
  )
}
