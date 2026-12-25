import { useEffect } from 'react'
import { newsSince, type Beat, type News } from '../../shared/history'
import { countOf, loopOf } from '../../shared/loops'
import type { Page } from '../../shared/journeys'
import type { Board } from '../../shared/types'
import { useWords } from '../strings'
import { Icon, STATE_ICON } from './icons'

export interface Replaying { since: number; i: number; playing: boolean }
const when = (t: number, pt: boolean) => { const d = new Date(t), today = new Date().toDateString() === d.toDateString(); return d.toLocaleString(pt ? 'pt-BR' : undefined, today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }

/** The way back through the work: one place on the line for each moment something happened, however long lay between them. */
export function Replay({ board, shown, beats, at, onChange, onClose }: { board: Board; shown: Board; beats: Beat[]; at: Replaying; onChange: (r: Replaying) => void; onClose: () => void }) {
  const t = useWords(), last = beats.length - 1, beat = beats[at.i]
  useEffect(() => {
    if (!at.playing) return
    const id = setTimeout(() => onChange(at.i >= last ? { ...at, playing: false } : { ...at, i: at.i + 1 }), at.i < 0 ? 700 : beats.length > 40 ? 650 : 1250)
    return () => clearTimeout(id)
  }, [at])
  const { done, all, share } = countOf(shown)
  const names = beat?.what.map(w => { const n = board.nodes.find(x => x.id === w.node), l = w.kind === 'round' ? loopOf(board, w.node) : undefined; if (l) { const r = l.past.find(x => x.n === w.n); return `${t.roundOver(l.word ?? t.round, w.n ?? 0)}${r?.score ? `: ${r.score}` : ''}` } return n && `${n.title}: ${w.kind === 'state' || (w.kind === 'added' && w.state !== 'planned') ? t.states[w.state!] : t.news[w.kind as 'added']}` }).filter(Boolean) ?? []
  return (
    <section className="panel strip replay" aria-label={t.replay}>
      <button className="iconbutton" onClick={() => onChange(at.playing ? { ...at, playing: false } : { ...at, i: at.i >= last ? -1 : at.i, playing: true })} aria-label={at.playing ? t.stopPlay : t.play} title={at.playing ? t.stopPlay : t.play}><Icon name={at.playing ? 'pause' : 'play'} /></button>
      <div className="past">
        <p aria-live="polite"><b>{beat ? when(beat.at, t.lang === 'pt') : t.beginning}</b><span>{names.slice(0, 2).join(', ')}{names.length > 2 ? ` ${t.andMore(names.length - 2)}` : ''}</span><em>{t.ofDone(done, all)}</em></p>
        <input type="range" min={0} max={beats.length} value={at.i + 1} onChange={e => onChange({ ...at, i: Number(e.target.value) - 1, playing: false })} aria-label={t.replay} aria-valuetext={beat ? when(beat.at, t.lang === 'pt') : t.beginning} style={{ '--at': `${((at.i + 1) / Math.max(1, beats.length)) * 100}%`, '--done': share } as React.CSSProperties} />
      </div>
      <button className="button" onClick={onClose}>{t.backToNow}</button>
    </section>
  )
}

/** What changed while the person was away. It takes the place of the progress card until it is closed. */
export function Newsletter({ board, pages, since, onSelect, onReplay, onClose }: { board: Board; pages: Page[]; since: number; onSelect: (id: string) => void; onReplay: () => void; onClose: () => void }) {
  const t = useWords(), news = newsSince(board, since)
  const said = (n: News) => (n.kind === 'state' ? t.states[n.node.state] : t.news[n.kind])
  const mins = Math.max(1, Math.round((Date.now() - since) / 60_000))
  const home = (id: string) => pages.length > 1 ? pages.find(p => p.board.nodes.some(n => n.id === id))?.title : undefined
  return (
    <section className="panel progress news" role="status">
      <button className="iconbutton close" onClick={onClose} aria-label={t.close}><Icon name="cross" /></button>
      <h2>{t.sinceTitle}</h2><p className="quiet">{t.sinceText(news.length, mins)}</p>
      <ul data-scroll>{news.slice(0, 30).map(n => <li key={n.node.id}><button onClick={() => onSelect(n.node.id)}><i data-state={n.node.state}><Icon name={STATE_ICON[n.node.state]} size={13} /></i><span><b>{n.node.title}</b><small>{said(n)}{home(n.node.id) ? `, ${home(n.node.id)}` : ''}</small></span></button></li>)}</ul>
      <button className="button" onClick={onReplay}><Icon name="replay" />{t.watchIt}</button>
    </section>
  )
}
