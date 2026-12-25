import { useEffect, useState } from 'react'
import { loopOf } from '../../shared/loops'
import type { Board } from '../../shared/types'
import { Icon, STATE_ICON } from '../ui/icons'
import { useWords } from '../strings'

const clock = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s` : s < 300 && s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` }
export function useNow(on: boolean): number {
  const [now, set] = useState(Date.now)
  useEffect(() => { if (!on) return; const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i) }, [on])
  return now
}

export function TimelineView({ board, onSelect }: { board: Board; onSelect: (id: string) => void }) {
  const t = useWords(), tick = useNow(board.live && board.busy)
  /** A step on a ring was worked on once in every round. */
  const before = (id: string) => (loopOf(board, id)?.past ?? []).flatMap(r => { const s = r.steps?.[id]; return s?.from !== undefined ? [{ from: s.from, to: s.to ?? r.at, state: s.state }] : [] })
  const rows = board.nodes.flatMap(n => { const was = before(n.id), from = Math.min(...was.map(w => w.from), n.startedAt ?? Infinity); return from < Infinity ? [{ ...n, was, first: from }] : [] }).sort((a, b) => a.first - b.first)
  if (!rows.length) return <div className="listview"><p className="quiet">{t.noTimes}</p></div>
  const end = board.live ? tick : Math.max(...rows.map(n => n.endedAt ?? n.startedAt ?? n.first), ...rows.flatMap(n => n.was.map(w => w.to)), ...board.agents.map(a => a.endedAt ?? a.startedAt)), start = rows[0]!.first, span = Math.max(1000, end - start)
  return (
    <div className="listview timeline" data-scroll>
      {rows.map(n => {
        const bars = [...n.was.map(w => ({ ...w, before: true })), ...(n.startedAt !== undefined ? [{ from: n.startedAt, to: n.endedAt ?? end, state: n.state, before: false }] : [])]
        return (
          <button key={n.id} className="timerow" onClick={() => onSelect(n.id)}>
            <b data-fit>{n.title}</b>
            <span className="lane">{bars.map((x, i) => <i key={i} className={x.before ? 'before' : ''} data-state={x.state} style={{ left: `${((x.from - start) / span) * 100}%`, width: `${Math.max(0.8, ((x.to - x.from) / span) * 100)}%` }} />)}</span>
            <em>{clock(bars.reduce((s, x) => s + x.to - x.from, 0))}</em>
          </button>
        )
      })}
    </div>
  )
}

export function AgentsView({ board, onSelect }: { board: Board; onSelect: (id: string) => void }) {
  const t = useWords(), tick = useNow(board.live)
  if (!board.agents.length) return <div className="listview"><p className="quiet">{t.noAgents}</p></div>
  return (
    <div className="listview crew" data-scroll>
      {board.agents.map(a => {
        const node = board.nodes.find(n => n.id === a.node), track = board.tracks.find(x => x.id === node?.track)
        return (
          <article key={a.id} className="agent" data-running={a.state === 'running'} style={{ '--track': track?.color ?? 'var(--accent)' } as React.CSSProperties}>
            <span className="face" aria-hidden="true">{a.name.slice(0, 1).toUpperCase()}</span>
            <div><h3>{a.name}</h3><p>{a.now ?? (a.state === 'running' ? '…' : a.state === 'finished' ? t.done : t.states.failed)}</p></div>
            <footer><span>{clock((a.endedAt ?? tick) - a.startedAt)}</span><span>{a.tools} {t.actions}</span>{node && <button className="textbutton" onClick={() => onSelect(node.id)}><Icon name={STATE_ICON[node.state]} size={14} />{node.title}</button>}</footer>
          </article>
        )
      })}
    </div>
  )
}
