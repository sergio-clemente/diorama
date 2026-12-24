import '@fontsource-variable/overpass'
import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/newsreader'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/young-serif'
import '@fontsource/im-fell-english'
import '@fontsource/gaegu/latin-400.css'
import '@fontsource/gaegu/latin-700.css'
import '@fontsource-variable/fredoka'
import './app.css'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Issue, Snapshot, ViewId } from '../shared/types'
import { App } from './App'
import { api, isCheck } from './bridge'
import { lookForProblems } from './checks'

function Live() {
  const [snap, set] = useState<Snapshot>()
  useEffect(() => { api.onState(set); void api.snapshot().then(set) }, [])
  return snap ? <App snap={snap} /> : null
}

/** Draws what it is handed, waits until it stands still, and reports what is wrong with it. */
function Check() {
  const [job, set] = useState<{ snapshot: Snapshot; scene?: string; view?: ViewId; journey?: string; n: number }>()
  const problems = useRef<Issue[]>([])
  useEffect(() => { let n = 0; api.onCheck(c => { problems.current = []; set({ ...c, n: ++n }) }) }, [])
  useEffect(() => {
    if (!job) return
    let off = false
    void (async () => {
      await document.fonts.ready
      const sealed = job.scene && job.snapshot.board?.scenes[job.scene]?.kind === 'handmade'
      await new Promise(r => setTimeout(r, sealed ? 1500 : 350))
      if (!off) api.checked([...problems.current, ...lookForProblems()].slice(0, 20))
    })()
    return () => { off = true }
  }, [job])
  return job ? <App key={job.n} snap={job.snapshot} only={{ scene: job.scene, view: job.view, journey: job.journey }} onProblem={text => problems.current.push({ level: 'fix', where: 'script', text })} /> : null
}
createRoot(document.getElementById('root')!).render(isCheck ? <Check /> : <Live />)
