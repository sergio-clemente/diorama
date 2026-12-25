import { useEffect, useRef, useState } from 'react'
import { useWords } from '../strings'
import { Icon } from './icons'

/** A field that saves with Enter or when left, and gives up with Escape. */
export function NameField({ value, max, label, always, onSave, onDone }: { value: string; max: number; label: string; /** Saves an unchanged name too, but only with Enter. */ always?: boolean; onSave: (v: string) => void; onDone: () => void }) {
  const [text, setText] = useState(value), over = useRef(false), ref = useRef<HTMLInputElement>(null)
  useEffect(() => ref.current?.select(), [])
  const end = (save: boolean) => { if (over.current) return; over.current = true; if (save && text.trim() && (always || text.trim() !== value)) onSave(text.trim()); onDone() }
  return <input ref={ref} className="namefield" autoFocus value={text} maxLength={max} aria-label={label} onChange={e => setText(e.target.value)} onBlur={() => end(!always)} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false) }} />
}
/** A heading the person can rename. */
export function Title({ value, max, onSave }: { value: string; max: number; onSave?: ((v: string) => void) | undefined }) {
  const [on, setOn] = useState(false), t = useWords()
  if (on && onSave) return <NameField value={value} max={max} label={t.rename} onSave={onSave} onDone={() => setOn(false)} />
  return <h2 className="title">{value}{onSave && <button className="iconbutton small" onClick={() => setOn(true)} aria-label={t.rename} title={t.rename}><Icon name="pen" size={16} /></button>}</h2>
}
