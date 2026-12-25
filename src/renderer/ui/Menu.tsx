import { useEffect, useRef, useState } from 'react'
import { findSteps } from '../../shared/decisions'
import type { Page } from '../../shared/journeys'
import type { Board } from '../../shared/types'
import { useWords } from '../strings'
import { Icon, STATE_ICON, type IconName } from './icons'

/** A button with a small card under it. It closes when something is chosen, with Escape, or with a press outside. */
export function Menu({ label, icon, text, pressed, children }: { label: string; icon?: IconName; text?: string | undefined; pressed?: boolean; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false), close = () => setOpen(false)
  return (
    <span className="menu" onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close() } }}>
      {open && <div className="away" onClick={close} />}
      <button className={text ? 'moretab' : 'skybutton'} aria-haspopup="true" aria-expanded={open} aria-selected={pressed} aria-label={label} title={label} onClick={() => setOpen(!open)}>{icon && <Icon name={icon} />}{text}{text && <Icon name="down" size={14} />}</button>
      {open && <div className="panel menucard" data-scroll>{children(close)}</div>}
    </span>
  )
}

/** Finding a step by its words, on any journey. */
export function Find({ board, pages, onSelect, onClose }: { board: Board; pages: Page[]; onSelect: (id: string) => void; onClose: () => void }) {
  const t = useWords(), [text, setText] = useState(''), [at, setAt] = useState(0)
  const found = findSteps(board, text), list = useRef<HTMLUListElement>(null)
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [at])
  const go = (i: number) => { const n = found[i]; if (n) { onClose(); onSelect(n.id) } }
  return (
    <div className="finder" onClick={onClose}>
      <div className="panel" role="dialog" aria-label={t.find} onClick={e => e.stopPropagation()}>
        <div className="findbox"><Icon name="find" /><input autoFocus value={text} placeholder={t.findHint} aria-label={t.find} onChange={e => { setText(e.target.value); setAt(0) }} onKeyDown={e => {
          if (e.key === 'Escape') { e.stopPropagation(); onClose() }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, Math.min(found.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))) }
          if (e.key === 'Enter') go(at)
        }} /></div>
        {text.trim() && (found.length ? <ul ref={list} role="listbox" data-scroll>{found.slice(0, 40).map((n, i) => {
          const home = pages.length > 1 ? pages.findIndex(p => p.board.nodes.some(x => x.id === n.id)) : -1
          return <li key={n.id} role="option" aria-selected={i === at}><button tabIndex={-1} onPointerMove={() => setAt(i)} onClick={() => go(i)}><i data-state={n.state}><Icon name={STATE_ICON[n.state]} size={13} /></i><span><b>{n.title}</b><small>{t.states[n.state]}{home >= 0 ? `, ${pages[home]!.title ?? `${t.journey} ${home + 1}`}` : ''}</small></span></button></li>
        })}</ul> : <p className="quiet">{t.noneFound}</p>)}
      </div>
    </div>
  )
}
