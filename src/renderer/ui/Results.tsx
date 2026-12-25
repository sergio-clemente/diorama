import { useEffect, useRef, useState } from 'react'
import type { BoardNode, Result } from '../../shared/types'
import { act } from '../bridge'
import { useWords } from '../strings'
import { Icon } from './icons'

export type Shown = Exclude<Result, { kind: 'file' }>
export const picturesOf = (n: BoardNode | undefined): Shown[] => (n?.results ?? []).filter((r): r is Shown => r.kind !== 'file')

/** What a step produced, inside its card. */
export function Results({ node, onView }: { node: BoardNode; onView: (i: number) => void }) {
  const t = useWords(), pictures = picturesOf(node), files = (node.results ?? []).filter(r => r.kind === 'file')
  if (!node.results?.length) return null
  return (
    <section className="results">
      <h3>{t.results}</h3>
      {pictures.length > 0 && <ul className="shots">{pictures.map((r, i) => <li key={r.id}><button onClick={() => onView(i)} aria-label={`${t.enlarge}: ${r.title}`}>
        <span data-kind={r.kind}>{r.kind === 'picture' ? <img src={r.src} alt="" /> : <><img src={r.before} alt="" /><img src={r.after} alt="" /></>}</span><b>{r.title}</b></button></li>)}</ul>}
      {files.map(r => <button key={r.id} className="fileline" onClick={() => act({ type: 'reveal', node: node.id, result: r.id })} title={r.kind === 'file' ? r.path : ''}><Icon name="page" size={17} /><span><b>{r.title}</b><small>{t.inFolder}</small></span></button>)}
    </section>
  )
}

/** Two pictures of one thing, one over the other, with a line to draw between them. */
function Compare({ r }: { r: Extract<Result, { kind: 'compare' }> }) {
  const t = useWords(), [at, setAt] = useState(50), [shape, setShape] = useState<number>()
  return (
    <div className="compare" style={{ '--at': `${at}%`, ...(shape ? { aspectRatio: shape, width: `min(100%, ${shape * 74}vh)` } : {}) } as React.CSSProperties}>
      <img src={r.after} alt={`${r.title}, ${t.after}`} onLoad={e => setShape(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
      <img className="was" src={r.before} alt={`${r.title}, ${t.before}`} />
      <span style={{ opacity: at > 14 ? 1 : 0 }}>{t.before}</span><span style={{ opacity: at < 86 ? 1 : 0 }}>{t.after}</span><i />
      <input type="range" min={0} max={100} value={at} onChange={e => setAt(Number(e.target.value))} aria-label={t.slideCompare} />
    </div>
  )
}

/** The pictures of a step, as large as the window lets them. */
export function Lightbox({ node, at, onGo, onClose }: { node: BoardNode; at: number; onGo: (i: number) => void; onClose: () => void }) {
  const t = useWords(), all = picturesOf(node), r = all[Math.min(at, all.length - 1)], shut = useRef<HTMLButtonElement>(null)
  useEffect(() => shut.current?.focus(), [])
  if (!r) return null
  return (
    <div className="scrim lightbox" role="dialog" aria-label={r.title} onClick={onClose}>
      <figure onClick={e => e.stopPropagation()}>
        <div className="frame">{r.kind === 'picture' ? <img key={r.src} src={r.src} alt={r.title} /> : <Compare key={r.id} r={r} />}</div>
        <figcaption className="panel">
          {all.length > 1 && <button className="iconbutton" disabled={at <= 0} onClick={() => onGo(at - 1)} aria-label={t.prev}><Icon name="left" /></button>}
          <span><b>{r.title}</b><small>{node.title}{all.length > 1 ? `, ${at + 1} ${t.of} ${all.length}` : ''}</small></span>
          {all.length > 1 && <button className="iconbutton" disabled={at >= all.length - 1} onClick={() => onGo(at + 1)} aria-label={t.next}><Icon name="right" /></button>}
          <button ref={shut} className="iconbutton" onClick={onClose} aria-label={t.close}><Icon name="cross" /></button>
        </figcaption>
      </figure>
    </div>
  )
}
