import { useMemo } from 'react'
import { choicesOf } from '../../shared/decisions'
import { stateOf, type Page } from '../../shared/journeys'
import { progressOf } from '../../shared/model'
import type { Board } from '../../shared/types'
import { useWords } from '../strings'
import { Icon } from '../ui/icons'
import { COL, layoutPlan, rowOf } from '../../shared/layout'
import { countOf } from '../../shared/loops'
import { colorOf } from './Ring'
import { drawn, frameOf, linesOf, placesOf } from './World'

/** A journey seen from far away: its way, its drawings, and what is done. */
function Far({ board }: { board: Board }) {
  const places = useMemo(() => placesOf(board), [board.nodes, board.edges, board.loops]), lines = useMemo(() => linesOf(board, places), [board.nodes, board.edges, places])
  const b = frameOf(board), byId = new Map(board.nodes.map(n => [n.id, n]))
  const color = (track?: string) => board.tracks.find(x => x.id === track)?.color ?? board.look.palette.accent
  return (
    <svg viewBox={`${b.x} ${b.y - 30} ${b.w} ${b.h + 20}`} aria-hidden="true">
      {board.look.ground && <image href={drawn(board.look.ground.svg)} x={board.look.ground.at.col * 244} y={board.look.ground.at.row * 176} width={board.look.ground.size.cols * 244} height={board.look.ground.size.rows * 176} />}
      {layoutPlan(board).rings.map(g => <g key={g.loop.id} transform={`translate(${g.col * COL} ${g.row * rowOf(board)})`}><circle r={g.r} fill="var(--surface)" fillOpacity=".5" stroke={colorOf(board, g.loop)} strokeWidth="15" />{g.loop.steps.length > 1 && <path d="M-26 -34A43 43 0 1 1 -43 4M-26 -58V-32H-52" fill="none" stroke={colorOf(board, g.loop)} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />}</g>)}
      {lines.map(e => <path key={e.id} d={e.d} fill="none" stroke={color(e.track ?? byId.get(e.to)!.track)} strokeWidth="11" strokeLinecap="round" opacity={byId.get(e.from)!.state === 'done' ? 1 : 0.42} />)}
      {board.nodes.map(n => {
        const p = places.get(n.id)!, r = n.type === 'milestone' ? 34 : 26
        return <g key={n.id} opacity={n.state === 'planned' || n.state === 'skipped' ? 0.6 : 1}>
          {n.picture ? <image href={drawn(n.picture)} x={p.x - 69} y={p.y - 70} width="138" height="100" /> : <circle cx={p.x} cy={p.y} r={r} fill={n.state === 'planned' ? 'var(--surface)' : `var(--state-${n.state})`} stroke={color(n.track)} strokeWidth="8" />}
          {n.picture && <circle cx={p.x + 50} cy={p.y + 18} r="17" fill={`var(--state-${n.state})`} stroke="var(--surface)" strokeWidth="5" />}
        </g>
      })}
    </svg>
  )
}

/** Every journey on one page. */
export function Atlas({ pages, current, onGo }: { pages: Page[]; current?: string | undefined; onGo: (id: string) => void }) {
  const t = useWords()
  return (
    <div className="atlas" data-few={pages.length < 4} data-scroll>
      {pages.map((p, i) => {
        const nodes = p.board.nodes, state = stateOf(nodes), { done, all } = countOf(p.board)
        const about = nodes.find(n => n.state === 'waiting') ?? nodes.find(n => n.state === 'working') ?? nodes.find(n => n.state === 'planned')
        return (
          <button key={p.id} className="panel land-card" aria-current={p.id === current || undefined} onClick={() => onGo(p.id)}>
            <span className="far-map"><Far board={p.board} /></span>
            <span className="land-words">
              <b>{p.title ?? `${t.journey} ${i + 1}`}</b><em>{t.ofDone(done, all)}</em>
              <span className="meter"><i style={{ transform: `scaleX(${progressOf(p.board)})` }} /></span>
              <small data-state={state}>{state === 'done' ? t.allDone : about ? `${about.state === 'planned' ? t.upNext : t.states[about.state]}: ${about.title}` : ''}</small>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** What was chosen, why, and what was not. */
export function Decisions({ board, onSelect }: { board: Board; onSelect: (id: string) => void }) {
  const t = useWords(), choices = choicesOf(board)
  if (!choices.length) return <div className="listview"><p className="quiet">{t.noChoices}</p></div>
  const day = (at: number) => new Date(at).toLocaleDateString(t.lang === 'pt' ? 'pt-BR' : undefined, { day: 'numeric', month: 'long' })
  return (
    <div className="listview choices" data-scroll>
      {choices.map(c => (
        <article key={c.id} data-open={c.open}>
          <header><p className="quiet">{c.open ? t.stillOpen : c.asked ? t.youChose : t.chosen}{c.at && !c.open ? `, ${day(c.at)}` : ''}</p>{c.asked && <p>{c.asked}</p>}<h2>{c.title}</h2></header>
          <div className="reason">
            {c.text && <p>{c.text}</p>}
            {c.why.map((w, i) => <p key={i}><b>{t.kinds.why}. </b>{w}</p>)}
            {c.rejected.length > 0 && <><h3>{t.notChosen}</h3><ul>{c.rejected.map((r, i) => <li key={i}><Icon name="cross" size={15} /><span><b>{r.title}</b>{r.why && <> {r.why}</>}</span></li>)}</ul></>}
            {c.node && <button className="textbutton" onClick={() => onSelect(c.node!.id)}>{t.onMap}</button>}
          </div>
        </article>
      ))}
    </div>
  )
}
