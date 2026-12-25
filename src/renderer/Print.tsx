import { useEffect, useState } from 'react'
import type { Look } from '../shared/types'
import { varsOf } from './App'
import { api } from './bridge'
import { STRINGS } from './strings'

export interface PrintJob { look: Look; strings: 'en' | 'pt'; sheets: { image: string; title: string; say?: string; notes: { kind: string; text: string }[] }[] }
/** The presentation on paper: each stop a page, its picture behind and its words in front. */
export function Print() {
  const [job, set] = useState<PrintJob>()
  useEffect(() => { document.documentElement.classList.add('paper'); api.onPrint(set) }, [])
  useEffect(() => {
    if (!job) return
    void (async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(i => i.decode().catch(() => undefined)))
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)))
      api.printed()
    })()
  }, [job])
  if (!job) return null
  const t = STRINGS[job.strings]
  return <div className="sheets" style={varsOf(job.look)}>{job.sheets.map((s, i) => (
    <section key={i} className="page"><img src={s.image} alt="" />
      <div className="caption"><h1>{s.title}</h1>{s.say && <p>{s.say}</p>}</div>
      {s.notes.length > 0 && <div className="margin">{s.notes.map((n, k) => <article key={k} className="note"><p><b>{t.kinds[n.kind as 'tip']}. </b>{n.text}</p></article>)}</div>}
    </section>
  ))}</div>
}
