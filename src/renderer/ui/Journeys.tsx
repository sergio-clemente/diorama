import { useState } from 'react'
import { progressOf } from '../../shared/model'
import { stateOf, type Page } from '../../shared/journeys'
import { act } from '../bridge'
import { useWords } from '../strings'
import { NameField } from './Editable'
import { Icon } from './icons'

/** How far a journey is: a ring that fills up, with a sign inside when it waits for the reader or is done. */
function Ring({ page }: { page: Page }) {
  const state = stateOf(page.board.nodes), r = 8, len = 2 * Math.PI * r
  return (
    <span className="ring" data-state={state} aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 22 22"><circle className="rest" cx="11" cy="11" r={r} /><circle className="part" cx="11" cy="11" r={r} strokeDasharray={`${progressOf(page.board) * len} ${len}`} /></svg>
      {state === 'done' ? <Icon name="check" size={12} /> : state === 'waiting' ? <Icon name="hand" size={14} /> : state === 'working' ? <i /> : null}
    </span>
  )
}

/** The pages of the board, one for each journey. A few are all in sight; many, or a narrow window, fold into a list. */
export function Journeys({ pages, at, narrow, fresh, onGo }: { pages: Page[]; at: number; narrow: boolean; /** Steps with news. */ fresh: ReadonlySet<string>; onGo: (id: string) => void }) {
  const t = useWords(), [open, setOpen] = useState(false), [naming, setNaming] = useState(false)
  const news = (p: Page) => p.board.nodes.some(n => fresh.has(n.id)) ? <em className="newdot" /> : null, canName = !pages[at]?.board.isExample
  const name = (p: Page) => p.title ?? `${t.journey} ${pages.indexOf(p) + 1}`
  const done = (p: Page) => { const all = p.board.nodes.filter(n => n.state !== 'skipped' && n.type !== 'finding'); return t.ofDone(all.filter(n => n.state === 'done').length, all.length) }
  const said = (p: Page) => { const s = stateOf(p.board.nodes); return `${name(p)}. ${done(p)}${s === 'waiting' || s === 'working' ? `. ${t.states[s]}` : ''}` }
  const page = pages[at]!
  const field = naming && <NameField value={name(page)} max={40} label={t.rename} onSave={title => act({ type: 'edit', edit: { do: 'journey-title', journey: page.id, title } })} onDone={() => setNaming(false)} />
  if (!narrow && pages.length <= 4) return (
    <nav className="journeys" aria-label={t.journeys}>
      {pages.map(p => p === page && field ? <span key={p.id} className="sign naming" aria-current="page"><Ring page={p} />{field}</span>
        : <button key={p.id} className="sign" aria-current={p === page ? 'page' : undefined} aria-label={said(p)} title={p === page && canName ? `${done(p)}. ${t.rename}` : done(p)} onClick={() => (p === page ? canName && setNaming(true) : onGo(p.id))}><Ring page={p} /><b>{name(p)}</b>{news(p)}{p === page && canName && <span className="pen"><Icon name="pen" size={14} /></span>}</button>)}
    </nav>
  )
  return (
    <nav className="journeys folded" aria-label={t.journeys} onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false) } }}>
      {open && <div className="away" onClick={() => setOpen(false)} />}
      <button className="sign step" disabled={at === 0} aria-label={t.prevJourney} title={t.prevJourney} onClick={() => onGo(pages[at - 1]!.id)}><Icon name="left" /></button>
      {field ? <span className="sign naming" aria-current="page"><Ring page={page} />{field}</span> : <button className="sign" aria-current="page" aria-expanded={open} aria-label={said(page)} onClick={() => setOpen(!open)}><Ring page={page} /><b>{name(page)}</b><small>{at + 1} {t.of} {pages.length}</small></button>}
      <button className="sign step" disabled={at === pages.length - 1} aria-label={t.nextJourney} title={t.nextJourney} onClick={() => onGo(pages[at + 1]!.id)}><Icon name="right" /></button>
      {open && <ul className="panel" data-scroll>{pages.map(p => <li key={p.id}><button aria-current={p === page ? 'page' : undefined} onClick={() => { setOpen(false); onGo(p.id) }}><Ring page={p} /><span><b>{name(p)}</b><small>{done(p)}</small></span>{news(p)}</button></li>)}{canName && <li><button onClick={() => { setOpen(false); setNaming(true) }}><Icon name="pen" size={16} /><span>{t.rename}</span></button></li>}</ul>}
    </nav>
  )
}
