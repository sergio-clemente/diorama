import { useEffect, useRef, useState } from 'react'
import { countOf, isLate } from '../../shared/loops'
import type { Board, BoardNode, Feedback, FeedbackKind, Note, ShelfItem } from '../../shared/types'
import { act } from '../bridge'
import { useWords, whenText } from '../strings'
import { NameField, Title } from './Editable'
import { Icon, STATE_ICON } from './icons'
import { Results } from './Results'
import type { Page } from '../../shared/journeys'

export function Say({ on, kind = 'comment', placeholder, label, onDone, autoFocus }: { on: string; kind?: FeedbackKind; placeholder?: string; label?: string; onDone?: () => void; autoFocus?: boolean }) {
  const [text, setText] = useState('')
  const t = useWords()
  const go = () => { if (!text.trim()) return; act({ type: 'feedback', kind, on, text: text.trim() }); setText(''); onDone?.() }
  return (
    <form className="say" onSubmit={e => { e.preventDefault(); go() }}>
      <textarea rows={2} value={text} autoFocus={autoFocus} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go() } }} placeholder={placeholder ?? t.comment} aria-label={placeholder ?? t.comment} />
      <button className="button" disabled={!text.trim()}>{label ?? t.add}</button>
    </form>
  )
}
export function Said({ items }: { items: Feedback[] }) {
  const t = useWords()
  if (!items.length) return null
  return <ul className="said">{items.map(f => <li key={f.id}><p>{f.text || t[f.kind === 'explain' ? 'explain' : f.kind === 'skip' ? 'skip' : 'change']}</p><small data-said={f.state}>{t[f.state]}</small>{f.reply && <p className="answer">{f.reply}</p>}</li>)}</ul>
}

export function NoteCard({ note, board }: { note: Note; board: Board }) {
  const [more, setMore] = useState(false), [reply, setReply] = useState(false)
  const t = useWords()
  return (
    <article className="note" data-kind={note.kind} data-note={note.on}>
      <p><b>{t.kinds[note.kind]}. </b>{note.text}</p>
      {more && note.more && <p className="more">{note.more}</p>}
      <Said items={board.feedback.filter(f => f.on === note.id)} />
      {reply ? <Say on={note.id} label={t.reply} autoFocus onDone={() => setReply(false)} /> : <footer>{note.more && <button className="textbutton" onClick={() => setMore(!more)}>{more ? t.less : t.more}</button>}{!board.isExample && <button className="textbutton" onClick={() => setReply(true)}>{t.reply}</button>}</footer>}
    </article>
  )
}

export function Inspector({ board, node, pages, doubt, onClose, onOpen, onView }: { onView: (i: number) => void; board: Board; node: BoardNode; pages: Page[]; doubt?: string | undefined; onClose: () => void; onOpen: () => void }) {
  const t = useWords()
  const [form, setForm] = useState<'add' | 'move' | 'change'>()
  useEffect(() => setForm(undefined), [node.id])
  const track = board.tracks.find(x => x.id === node.track)
  const notes = board.notes.filter(n => n.on === node.id), scene = node.scene ? board.scenes[node.scene] : undefined
  const open = !['done', 'skipped', 'failed'].includes(node.state)
  return (
    <aside className="panel inspector" data-scroll style={{ '--track': track?.color ?? 'var(--accent)' } as React.CSSProperties} aria-label={node.title}>
      <button className="iconbutton close" onClick={onClose} aria-label={t.close}><Icon name="cross" /></button>
      <p className="stateline" data-state={node.state}><Icon name={STATE_ICON[node.state]} size={15} />{t.states[node.state]}{node.by ? `, ${node.by}` : ''}</p>
      <Title key={node.id} value={node.title} max={90} onSave={board.isExample ? undefined : title => act({ type: 'edit', edit: { do: 'title', node: node.id, title } })} />
      {doubt && <p className="doubt">{doubt}</p>}
      {node.due !== undefined && <p className={isLate(node, Date.now()) && !board.isExample ? 'doubt' : 'quiet'}>{t.due}: {whenText(node.due, t.lang)}</p>}
      {node.now && <p className="nowline">{node.now}</p>}
      {node.text && <p>{node.text}</p>}
      {node.items && <ul className="items">{node.items.map((i, k) => <li key={k} data-done={!!i.done}><Icon name={i.done ? 'check' : 'dot'} size={15} />{i.text}</li>)}</ul>}
      <Results node={node} onView={onView} />
      {scene ? <button className="button main" onClick={onOpen}><Icon name="inside" />{t.openScene}</button>
        : node.sceneWanted ? <p className="quiet">{t.explaining}</p>
        : !board.isExample && <button className="button" onClick={() => act({ type: 'feedback', kind: 'explain', on: node.id, text: '' })}><Icon name="inside" />{t.explain}</button>}
      {notes.map(n => <NoteCard key={n.id} note={n} board={board} />)}
      <Said items={board.feedback.filter(f => f.on === node.id && f.kind !== 'explain' && f.kind !== 'edit')} />
      {!board.isExample && <>
        <Say on={node.id} />
        {form ? <Say key={form} on={node.id} kind={form} autoFocus placeholder={t[form === 'add' ? 'whatAdd' : form === 'move' ? 'whereMove' : 'whatChange']} label={t[form === 'add' ? 'addAfter' : form === 'move' ? 'moveStep' : 'change']} onDone={() => setForm(undefined)} />
          : <div className="acts"><button className="textbutton" onClick={() => setForm('change')}>{t.change}</button><button className="textbutton" onClick={() => setForm('add')}>{t.addAfter}</button>{open && <button className="textbutton" onClick={() => setForm('move')}>{t.moveStep}</button>}{open && <button className="textbutton" onClick={() => act({ type: 'feedback', kind: 'skip', on: node.id, text: '' })}>{t.skip}</button>}</div>}
        {board.nodes.length > 1 && <label className="pick">{t.journey}<select value={pages.find(p => p.board.nodes.some(n => n.id === node.id))?.id} onChange={e => act({ type: 'edit', edit: { do: 'journey', node: node.id, to: e.target.value } })}>{pages.map((p, i) => <option key={p.id} value={p.id}>{p.title ?? `${t.journey} ${i + 1}`}</option>)}<option value="">{t.newJourney}…</option></select></label>}
      </>}
    </aside>
  )
}

export function Progress({ board, doubts, onSelect }: { board: Board; doubts: ReadonlyMap<string, string>; onSelect: (id: string) => void }) {
  const t = useWords()
  const { done, all, going, share } = countOf(board)
  const now = board.nodes.filter(n => n.state === 'working' && !['idle', 'stopped'].includes(doubts.get(`${n.id} why`) ?? '')), waiting = board.feedback.filter(f => f.state === 'queued' && f.kind !== 'edit')
  const paused = [...board.feedback].reverse().find(f => f.kind === 'pause' || f.kind === 'resume')?.kind === 'pause'
  return (
    <section className="panel progress">
      <div className="count"><b>{t.ofDone(done, all)}</b>{board.live && !board.isExample && <button className="textbutton" onClick={() => act({ type: 'feedback', kind: paused ? 'resume' : 'pause', text: '' })}><Icon name={paused ? 'play' : 'pause'} size={14} />{paused ? t.resume : t.pause}</button>}</div>
      <div className="meter" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${share})` }} /></div>
      {going > 0 && <p className="quiet">{t.going(going)}</p>}
      {now.length ? <ul>{now.slice(0, 4).map(n => <li key={n.id}><button onClick={() => onSelect(n.id)} style={{ '--track': board.tracks.find(x => x.id === n.track)?.color ?? 'var(--accent)' } as React.CSSProperties}><i /><span><b>{n.title}</b>{(doubts.get(n.id) ?? n.now) && <small>{doubts.get(n.id) ?? n.now}</small>}</span></button></li>)}</ul> : <p className="quiet">{t.idle}</p>}
      {waiting.length > 0 && !board.isExample && <div className="waiting">
        <small>{!board.live ? t.notLiveHint : board.busy ? t.waitsPause : t.waitsSend}</small>
        {board.live && !board.busy && <button className="button main" onClick={() => act({ type: 'send-queued' })}>{t.send(waiting.length)}</button>}
      </div>}
    </section>
  )
}

function Ticket({ b, current, onOpen }: { b: ShelfItem; current: boolean; onOpen: () => void }) {
  const t = useWords(), [mode, setMode] = useState<'name' | 'delete'>()
  const send = (what: 'archive' | 'restore' | 'delete') => { setMode(undefined); act({ type: 'shelf', id: b.id, do: what }) }
  if (mode === 'delete') return <li className="ticketrow asking"><p><b>{b.title}</b>{t.removeAsk}</p><div className="acts"><button className="button main" autoFocus onClick={() => send('delete')}>{t.remove}</button><button className="button" onClick={() => setMode(undefined)}>{t.cancel}</button></div></li>
  const swatch = <span className="swatch" style={{ background: `linear-gradient(180deg, ${[...b.colors.slice(0, 3), b.colors[0]].slice(0, 3).join(', ')})` }}>{b.colors.slice(3).map((c, i) => <i key={i} style={{ background: c }} />)}</span>
  if (mode === 'name') return <li className="ticketrow"><div className="ticket">{swatch}<NameField value={b.title} max={90} label={t.rename} onSave={title => act({ type: 'shelf', id: b.id, do: 'rename', title })} onDone={() => setMode(undefined)} /></div></li>
  return (
    <li className="ticketrow">
      <button className="ticket" aria-current={current} onClick={onOpen}>{swatch}<span><b>{b.title}</b><small>{b.isExample ? t.example : b.needsYou ? t.needsYou : b.live ? t.live : t.notLive}, {Math.round(b.progress * 100)}%</small></span></button>
      {!b.isExample && <span className="ticketacts">
        <button className="iconbutton small" onClick={() => setMode('name')} aria-label={`${t.rename}: ${b.title}`} title={t.rename}><Icon name="pen" size={16} /></button>
        <button className="iconbutton small" onClick={() => send(b.archived ? 'restore' : 'archive')} aria-label={`${b.archived ? t.takeOut : t.putAway}: ${b.title}`} title={b.archived ? t.takeOut : t.putAway}><Icon name="away" size={16} /></button>
        {!b.live && <button className="iconbutton small" onClick={() => setMode('delete')} aria-label={`${t.remove}: ${b.title}`} title={t.remove}><Icon name="bin" size={16} /></button>}
      </span>}
    </li>
  )
}
export function Shelf({ items, current, onClose }: { items: ShelfItem[]; current?: string | undefined; onClose: () => void }) {
  const t = useWords(), ref = useRef<HTMLElement>(null), [away, setAway] = useState(false)
  useEffect(() => ref.current?.querySelector<HTMLElement>('[aria-current="true"], button')?.focus(), [])
  const kept = items.filter(b => !b.archived), put = items.filter(b => b.archived)
  const row = (b: ShelfItem) => <Ticket key={b.id} b={b} current={b.id === current} onOpen={() => { act({ type: 'open-board', id: b.id }); onClose() }} />
  return (
    <div className="scrim" onClick={onClose}>
      <aside ref={ref} className="shelf panel" data-scroll onClick={e => e.stopPropagation()} aria-label={t.boards}>
        <h2>{t.boards}</h2>
        {!items.length && <p className="quiet">{t.noBoardsText}</p>}
        <ul>{kept.map(row)}</ul>
        {put.length > 0 && <><button className="textbutton" aria-expanded={away} onClick={() => setAway(!away)}>{t.awayBoards(put.length)}<Icon name="down" size={14} /></button>{away && <ul>{put.map(row)}</ul>}</>}
      </aside>
    </div>
  )
}

/** Notes beside the picture, each tied to its subject by a line that follows the camera. */
export function Margin({ notes, board }: { notes: Note[]; board: Board }) {
  const svg = useRef<SVGSVGElement>(null), box = useRef<HTMLDivElement>(null)
  const ids = notes.map(n => n.id).join()
  useEffect(() => {
    let frame = 0, until = performance.now() + 2200
    const draw = () => {
      svg.current?.querySelectorAll('g').forEach((g, i) => {
        const card = box.current?.querySelectorAll('.note')[i], on = notes[i]?.on
        const mark = on && [...document.querySelectorAll<HTMLElement>('[data-target]')].find(e => e.dataset.target === on && !e.closest('.faded'))
        const target = mark && (mark.querySelector('.mark, .partbutton > svg') ?? mark)
        if (!card || !target) { g.style.opacity = '0'; return }
        const a = card.getBoundingClientRect(), b = target.getBoundingClientRect()
        const from = { x: a.left, y: a.top + Math.min(26, a.height / 2) }, to = { x: b.right + 5, y: b.top + b.height / 2 }
        const show = to.x < from.x - 24 && to.y > 40 && to.y < innerHeight - 100
        g.style.opacity = show ? '1' : '0'
        if (show) { const m = Math.max(to.x + 14, from.x - 46); g.children[0]!.setAttribute('d', `M${from.x} ${from.y}H${m}L${Math.min(m, to.x + 14)} ${to.y}H${to.x}`); g.children[1]!.setAttribute('cx', String(to.x)); g.children[1]!.setAttribute('cy', String(to.y)) }
      })
      frame = performance.now() < until ? requestAnimationFrame(draw) : 0
    }
    const wake = () => { until = performance.now() + 1400; frame ||= requestAnimationFrame(draw) }
    frame = requestAnimationFrame(draw)
    const events = ['wheel', 'pointermove', 'resize', 'keydown', 'click'] as const
    events.forEach(e => addEventListener(e, wake, { passive: true }))
    return () => { cancelAnimationFrame(frame); events.forEach(e => removeEventListener(e, wake)) }
  })
  return <>
    <svg ref={svg} className="leaders" aria-hidden="true">{notes.map(n => <g key={n.id}><path /><circle r="4" /></g>)}</svg>
    <div ref={box} className="margin" data-scroll key={ids}>{notes.map(n => <NoteCard key={n.id} note={n} board={board} />)}</div>
  </>
}

export interface StripItem { id: string; title: string; chapter?: string | undefined; color?: string | undefined; state?: string | undefined }
/** The way through: a line with a stop for each step, as over the doors of a train. */
export function Strip({ items, at, onGo, playing, onPlay, extra }: { items: StripItem[]; at: number; onGo: (i: number) => void; playing: boolean; onPlay: () => void; extra?: React.ReactNode }) {
  const t = useWords()
  const line = useRef<HTMLOListElement>(null)
  const [wide, setWide] = useState(true)
  useEffect(() => { const el = line.current; if (!el) return; const ro = new ResizeObserver(() => setWide(el.clientWidth / items.length > 104)); ro.observe(el); return () => ro.disconnect() }, [items.length])
  return (
    <nav className="panel strip" aria-label={t.presentation}>
      <button className="iconbutton" onClick={() => onGo(at - 1)} disabled={at <= 0} aria-label={t.prev}><Icon name="left" /></button>
      <ol ref={line} data-wide={wide}>
        {items.map((s, i) => (
          <li key={s.id} style={{ '--track': s.color ?? 'var(--accent)' } as React.CSSProperties} data-past={i < at} data-first={i === 0}>
            {s.chapter && s.chapter !== items[i - 1]?.chapter && (wide || s.chapter === items[at]?.chapter) && <span className="chapter">{s.chapter}</span>}
            <button onClick={() => onGo(i)} aria-current={i === at ? 'step' : undefined} aria-label={s.title} title={wide ? undefined : s.title}><i /></button>
            {(wide || i === at) && <span className="stoptitle">{s.title}</span>}
          </li>
        ))}
      </ol>
      <button className="iconbutton" onClick={() => onGo(at + 1)} disabled={at >= items.length - 1} aria-label={t.next}><Icon name="right" /></button>
      <button className="iconbutton" onClick={onPlay} aria-pressed={playing} aria-label={playing ? t.stopPlay : t.play} title={playing ? t.stopPlay : t.play}><Icon name={playing ? 'pause' : 'play'} /></button>
      {extra}
    </nav>
  )
}
