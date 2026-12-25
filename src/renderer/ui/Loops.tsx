import { useState } from 'react'
import { comingOf, entriesOf, roundOf, type Entry } from '../../shared/loops'
import type { Board, Loop, Round } from '../../shared/types'
import { act } from '../bridge'
import { useWords, whenText } from '../strings'
import { colorOf } from '../views/Ring'
import { Icon, STATE_ICON } from './icons'
import { NoteCard, Said, Say } from './Panels'

const span = (ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? '<1 min' : m < 90 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d` }
/** How one round went. */
export function RoundRow({ board, loop, round, short }: { board: Board; loop: Loop; round: Round; short?: boolean }) {
  const t = useWords(), steps = loop.steps.flatMap(id => { const s = round.steps?.[id], n = board.nodes.find(x => x.id === id); return s && n && s.state !== 'planned' && s.state !== 'skipped' ? [{ n, s }] : [] })
  return (
    <li className="roundrow" data-ok={round.ok}>
      <i><Icon name={round.ok === false ? 'cross' : round.ok ? 'check' : 'replay'} size={14} /></i>
      <div><p><b>{loop.word ?? t.round} {round.n}</b>{round.score && <em>{round.score}</em>}{!short && round.at > 0 && <small>{whenText(round.at, t.lang)}{round.from ? `, ${span(round.at - round.from)}` : ''}</small>}</p>
        {round.result && <p>{round.result}</p>}
        {!short && round.why && <p className="quiet">{t.whyAgain}: {round.why}</p>}
        {!short && steps.length > 1 && <p className="roundsteps">{steps.map(({ n, s }) => <span key={n.id} data-state={s.state}><Icon name={STATE_ICON[s.state]} size={12} />{n.title}</span>)}</p>}
      </div>
    </li>
  )
}

/** Everything about a loop: what it is for, how each round went, and a word to Claude about it. */
export function LoopPanel({ board, loop, onClose, onSelect }: { board: Board; loop: Loop; onClose: () => void; onSelect: (id: string) => void }) {
  const t = useWords(), [all, setAll] = useState(false), past = [...loop.past].reverse(), n = roundOf(loop), coming = comingOf(loop, Infinity, 3)
  const on = board.nodes.filter(x => loop.steps.includes(x.id) && ['working', 'waiting', 'blocked', 'failed'].includes(x.state))
  return (
    <aside className="panel inspector looppanel" data-scroll style={{ '--track': colorOf(board, loop) } as React.CSSProperties} aria-label={loop.title ?? t.loop}>
      <button className="iconbutton close" onClick={onClose} aria-label={t.close}><Icon name="cross" /></button>
      <p className="stateline" data-state={loop.done ? 'done' : 'working'}><Icon name={loop.done ? 'check' : 'replay'} size={15} />{loop.done ? t.doneAfter(n) : `${loop.word ?? t.round} ${n}${loop.times ? ` ${t.ofTimes(loop.times)}` : ''}`}</p>
      <h2>{loop.title ?? board.nodes.find(x => x.id === loop.steps[0])?.title}</h2>
      {loop.until && <p>{t.until(loop.until)}</p>}
      {loop.every && <p>{loop.every}{coming.length > 0 && <>. {t.upNext}: {coming.map(at => whenText(at, t.lang)).join('; ')}</>}</p>}
      {!loop.done && on.map(x => <button key={x.id} className="textbutton" onClick={() => onSelect(x.id)}><Icon name={STATE_ICON[x.state]} size={14} />{x.title}: {t.states[x.state]}</button>)}
      <h3>{t.rounds}</h3>
      {past.length ? <ul className="rounds">{past.slice(0, all ? undefined : 6).map(r => <RoundRow key={r.n} board={board} loop={loop} round={r} />)}</ul> : <p className="quiet">{t.noRounds}</p>}
      {past.length > 6 && <button className="textbutton" onClick={() => setAll(!all)}>{all ? t.less : t.andMore(past.length - 6)}</button>}
      {board.notes.filter(x => x.on === loop.id).map(x => <NoteCard key={x.id} note={x} board={board} />)}
      <Said items={board.feedback.filter(f => f.on === loop.id && f.kind !== 'edit')} />
      {!board.isExample && <><Say on={loop.id} />{!loop.done && <div className="acts"><button className="textbutton" onClick={() => act({ type: 'feedback', kind: 'change', on: loop.id, text: t.stopWords })}>{t.stopAfter}</button></div>}</>}
    </aside>
  )
}

/** A month at a time: runs that were, runs to come, and what is due. It only shows what Claude said; nothing is started from here. */
export function CalendarView({ board, now, onSelect, onLoop }: { board: Board; now: number; onSelect: (id: string) => void; onLoop: (id: string) => void }) {
  const t = useWords(), lang = t.lang === 'pt' ? 'pt-BR' : undefined
  const first = entriesOf(board, now + 370 * 86_400_000, now), near = first.find(e => e.at >= now) ?? first.at(-1)
  const [shift, setShift] = useState(() => { if (!near) return 0; const d = new Date(near.at), n = new Date(now); return first.some(e => { const x = new Date(e.at); return x.getMonth() === n.getMonth() && x.getFullYear() === n.getFullYear() }) ? 0 : (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth() })
  const base = new Date(now), start = new Date(base.getFullYear(), base.getMonth() + shift, 1), end = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  // The week begins as it does where the reader is.
  const local = new Intl.Locale(lang ?? navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }, lead = (local.getWeekInfo?.() ?? local.weekInfo)?.firstDay ?? 1
  const before = (start.getDay() - (lead % 7) + 7) % 7, days = Math.round((end.getTime() - start.getTime()) / 86_400_000), cells = Math.ceil((before + days) / 7) * 7
  const day = (i: number) => new Date(start.getFullYear(), start.getMonth(), i - before + 1), same = (x: Date, at: number) => x.toDateString() === new Date(at).toDateString()
  const rows = entriesOf(board, end.getTime(), now).filter(e => e.at >= start.getTime() && e.at < end.getTime())
  const word = (e: Entry) => (e.kind === 'due' ? (e.late ? t.late : e.done ? t.states.done : t.due) : e.kind === 'run' ? e.score ?? (e.ok === false ? t.states.failed : t.states.done) : e.late ? t.doubts.quiet! : new Date(e.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }))
  return (
    <div className="listview calendar" data-scroll>
      <header><h2>{start.toLocaleDateString(lang, { month: 'long', year: 'numeric' })}</h2>{shift !== 0 && <button className="button" onClick={() => setShift(0)}>{t.today}</button>}<button className="iconbutton" onClick={() => setShift(shift - 1)} aria-label={t.prevMonth} title={t.prevMonth}><Icon name="left" /></button><button className="iconbutton" onClick={() => setShift(shift + 1)} aria-label={t.nextMonth} title={t.nextMonth}><Icon name="right" /></button></header>
      <ol className="weekdays" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <li key={i}>{new Date(2024, 0, 7 + (lead % 7) + i).toLocaleDateString(lang, { weekday: 'short' }).replace('.', '')}</li>)}</ol>
      <ol className="days" style={{ '--weeks': cells / 7 } as React.CSSProperties}>{Array.from({ length: cells }, (_, i) => {
        const d = day(i), own = d.getMonth() === start.getMonth(), here = own ? rows.filter(e => same(d, e.at)) : []
        return <li key={i} data-own={own} data-today={same(d, now)} aria-label={d.toLocaleDateString(lang, { day: 'numeric', month: 'long' })}><b>{d.getDate()}</b>
          {here.slice(0, 3).map((e, k) => <button key={k} data-kind={e.kind} data-ok={e.ok} data-first={e.first} data-late={e.late} data-done={e.done} title={`${e.title}, ${word(e)}`} onClick={() => (e.node ? onSelect(e.node) : onLoop(e.loop!))}><span>{e.title}</span><small>{word(e)}</small></button>)}
          {here.length > 3 && <small className="quiet">{t.andMore(here.length - 3)}</small>}</li>
      })}</ol>
      {!rows.length && <p className="quiet">{t.nothingOn}</p>}
    </div>
  )
}
