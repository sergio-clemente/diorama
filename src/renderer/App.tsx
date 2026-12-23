import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { inkOn, luminance } from '../shared/color'
import { progressOf } from '../shared/model'
import { FONTS, STATES, type Board, type Look, type Snapshot, type StageCommand, type Stop, type ViewId } from '../shared/types'
import { act, api, isCheck } from './bridge'
import { Camera, type Inset } from './camera'
import { Backdrop } from './looks/Backdrop'
import { Sealed } from './scenes/Others'
import { SceneStage, type Opened } from './scenes/SceneStage'
import { STRINGS, Words } from './strings'
import { Asks } from './ui/Asks'
import { Icon, STATE_ICON } from './ui/icons'
import { Inspector, Margin, Progress, Shelf, Strip, type StripItem } from './ui/Panels'
import { AgentsView, TimelineView } from './views/Lists'
import { MiniMap, World, boxOf, placesOf } from './views/World'

const STATE_COLORS = { planned: '#8E95B8', working: '#1F74D1', waiting: '#C26A00', blocked: '#A2456B', done: '#14806A', failed: '#C22F3D', skipped: '#7B8099' }
export function varsOf(look: Look): React.CSSProperties {
  const p = look.palette
  return {
    '--surface': p.surface, '--ink': p.ink, '--muted': p.muted, '--on-sky': p.onSky, ...(luminance(p.onSky) < 0.3 ? { '--tag': p.surface, '--rest': p.surface, '--rest-line': p.muted } : { '--tag': p.onSky, '--rest': `color-mix(in srgb, ${p.ink} 62%, transparent)`, '--rest-line': p.surface }), '--accent': p.accent, '--part': p.part ?? p.accent, '--on-accent': inkOn(p.accent, p.ink, p.surface), '--corner': `${look.corner}px`, '--pace': look.pace ?? 1,
    '--display': `${FONTS[look.type.display]}, system-ui, sans-serif`, '--body': `${FONTS[look.type.body]}, system-ui, sans-serif`,
    ...Object.fromEntries(STATES.map(s => [`--state-${s}`, p.states?.[s] ?? STATE_COLORS[s]])),
  } as React.CSSProperties
}
function storyOf(b: Board): Stop[] {
  if (b.story.length) return b.story
  const at = placesOf(b)
  return [...b.nodes].sort((x, y) => at.get(x.id)!.x - at.get(y.id)!.x || at.get(x.id)!.y - at.get(y.id)!.y).map(n => ({ id: n.id, title: n.title, node: n.id, ...(n.text ? { say: n.text } : {}), ...(n.track ? { chapter: b.tracks.find(t => t.id === n.track)?.title ?? n.track } : {}) }))
}

export function App({ snap, only, onProblem }: { snap: Snapshot; only?: { scene?: string | undefined; view?: ViewId | undefined }; onProblem?: (t: string) => void }) {
  const { board, stage } = snap, t = STRINGS[snap.strings]
  const cam = useMemo(() => new Camera(), [board?.id])
  const [view, setView] = useState<ViewId>(only?.view ?? 'overview')
  const [stack, setStack] = useState<Opened[]>(only?.scene ? [{ scene: only.scene }] : [])
  /** Whether the open scene belongs to the current stop of the presentation, or the reader opened it. */
  const [byStop, setByStop] = useState(false)
  const [index, setIndex] = useState(0), [stop, setStop] = useState(0)
  const [selected, setSelected] = useState<string>(), [picked, setPicked] = useState<string>()
  const [highlight, setHighlight] = useState<string[]>([])
  const [playing, setPlaying] = useState(false), [follow, setFollow] = useState(false)
  const [shelf, setShelf] = useState(false), [key, setKey] = useState(false), [idle, setIdle] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: boolean | undefined; n: number }>()
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const boardRef = useRef(board)
  /** Where the reader is, known at once: two quick presses are two steps. */
  const here = useRef({ stop: 0, index: 0 })
  boardRef.current = board
  useEffect(() => { here.current.index = index }, [index, stack])

  const story = useMemo(() => (board ? storyOf(board) : []), [board])
  const top = stack.at(-1), scene = top && board?.scenes[top.scene], steps = scene?.steps ?? []
  const presenting = view === 'presentation', narrow = size.w < 980
  const current = story[Math.min(stop, story.length - 1)]
  const freeScene = !!scene && !(presenting && byStop && stack.length === 1)
  const step = steps[index]
  const caption = freeScene ? { title: step?.title ?? scene.title, say: step?.text ?? scene.text } : presenting ? { title: current?.title, say: current?.say } : null
  const notes = !board ? [] : scene ? board.notes.filter(n => n.on.startsWith(`${scene.id}:`) && (!steps.length || step?.focus?.includes(n.on.slice(scene.id.length + 1)) || picked === n.on.slice(scene.id.length + 1))).slice(0, 3)
    : presenting && current?.node ? board.notes.filter(n => n.on === current.node).slice(-3) : []
  const hasStrip = presenting || (freeScene && steps.length > 1)
  const inset: Inset = {
    left: caption && !narrow ? 430 : 36, right: (notes.length && !narrow ? 340 : 36) + (!scene && !presenting && selected && !narrow ? 380 : 0),
    top: 72, bottom: (hasStrip ? 142 : 40) + (caption && narrow ? 170 : 0),
  }

  // The map keeps clear of the agent's own panels.
  const taken = (side: string, or: number) => Math.max(0, ...stage.panels.filter(p => p.side === side).map(p => (p.size ?? or) + 20))
  const room: Inset = { left: 60 + taken('left', 340), right: 60 + taken('right', 340), top: 84, bottom: Math.max(150, 50 + taken('bottom', 220)) }
  const roomRef = useRef(room)
  roomRef.current = room
  const fit = useCallback((quick?: boolean) => {
    const b = boardRef.current; if (!b) return
    const v = cam.frame(boxOf([...placesOf(b).values()]), roomRef.current)
    if (quick) cam.set(v); else void cam.fly(v)
    cam.touched = false
  }, [cam])
  const goNode = useCallback((ids: string[], where: Inset, maxK = 1.25) => {
    const b = boardRef.current; if (!b) return
    const at = placesOf(b), p = ids.map(i => at.get(i)).filter(q => !!q)
    if (!p.length) return
    const box = boxOf(p)
    void cam.fly(cam.frame({ x: box.x - 130, y: box.y - 100, w: box.w + 260, h: box.h + 200 }, where, maxK))
    cam.touched = true
  }, [cam])

  /** Moves only as far as it must: a step already in clear view stays where the reader pressed it. */
  const reveal = useCallback((id: string) => {
    const b = boardRef.current, p = b && placesOf(b).get(id); if (!p) return
    const k = Math.max(0.8, cam.view.k), right = innerWidth < 980 ? 0 : 400
    const s = { x: (p.x - cam.view.x) * k + cam.width / 2, y: (p.y - cam.view.y) * k + cam.height / 2 }, half = 104 * k
    const to = { x: Math.max(24 + half, Math.min(cam.width - right - 24 - half, s.x)), y: Math.max(70 + 44 * k, Math.min(cam.height - 40 - 110 * k, s.y)) }
    if (k === cam.view.k && Math.hypot(to.x - s.x, to.y - s.y) < 2) return
    void cam.fly({ k, x: cam.view.x + (s.x - to.x) / k, y: cam.view.y + (s.y - to.y) / k }, 0.45)
    cam.touched = true
  }, [cam])
  const insetRef = useRef(inset)
  insetRef.current = inset

  // A board that opens, or whose plan grows before anyone touched the camera, is shown whole.
  useEffect(() => { setStack(only?.scene ? [{ scene: only.scene }] : []); setSelected(undefined); setStop(0); setIndex(0); requestAnimationFrame(() => fit(true)) }, [board?.id])
  useEffect(() => { if (!cam.touched && !presenting) fit(!board?.nodes.length || isCheck) }, [board?.nodes.length, size.w, size.h, room.left, room.right, room.bottom])
  useEffect(() => { const f = () => setSize({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])

  const goStop = useCallback((i: number) => {
    const s = story[Math.max(0, Math.min(story.length - 1, i))]; if (!s) return
    here.current.stop = story.indexOf(s)
    setStop(here.current.stop); setPicked(undefined)
    if (s.scene && boardRef.current?.scenes[s.scene]) {
      setStack(old => (old.length === 1 && old[0]!.scene === s.scene ? old : [{ scene: s.scene!, from: s.node ? centerOf(s.node) : undefined }]))
      setByStop(true); setIndex(s.step ?? 0)
    } else {
      setStack([]); setByStop(false)
      const ids = s.frame?.length ? s.frame : s.node ? [s.node] : []
      const w = { ...insetRef.current, left: innerWidth < 980 ? 36 : 440, right: innerWidth < 980 ? 36 : 340, bottom: innerWidth < 980 ? 320 : 150 }
      if (ids.length) goNode(ids, w)
      else { const b = boardRef.current!; void cam.fly(cam.frame(boxOf([...placesOf(b).values()]), { ...w, right: 50 })) }
    }
  }, [story, goNode, cam])
  const change = useCallback((v: ViewId) => {
    setView(v); setPlaying(false); setStack([]); setByStop(false); setPicked(undefined); setSelected(undefined); setHighlight([])
    if (v === 'overview') fit()
  }, [fit])
  useEffect(() => { if (presenting) goStop(only ? 0 : stop) }, [presenting])

  const open = useCallback((o: Opened, deeper = false) => { setStack(old => (deeper ? [...old, o] : [o])); setIndex(0); setPicked(undefined); setByStop(false) }, [])
  const back = useCallback(() => { setStack(old => old.slice(0, -1)); setIndex(0); setPicked(undefined) }, [])
  const select = useCallback((id: string) => { setSelected(id); setStack([]); if (view !== 'overview') { setView('overview') } reveal(id) }, [reveal, view])
  const goStep = useCallback((i: number) => { here.current.index = Math.max(0, Math.min(steps.length - 1, i)); setIndex(here.current.index) }, [steps.length])
  const move = useCallback((d: number) => {
    if (freeScene) goStep(here.current.index + d)
    else if (presenting) goStop(here.current.stop + d)
  }, [freeScene, presenting, goStop, goStep])

  // What the agent asks of the window.
  const obey = useRef((_: StageCommand) => {})
  obey.current = c => {
    if (c.do === 'view') change(c.view)
    if (c.do === 'play') { if (!presenting && c.on) change('presentation'); setPlaying(c.on) }
    if (c.do === 'stop') { const i = story.findIndex(s => s.id === c.stop); if (!presenting) setView('presentation'); if (i >= 0) setTimeout(() => goStop(i), 30) }
    if (c.do === 'highlight') setHighlight(c.nodes)
    if (c.do === 'toast') setToast({ text: c.text, undo: c.undo, n: Date.now() })
    if (c.do === 'go') {
      if (c.fit) { setStack([]); fit() }
      if (c.scene && board?.scenes[c.scene]) { open({ scene: c.scene, from: c.node ? centerOf(c.node) : undefined }); setIndex(c.step ?? 0) }
      else if (c.node) { setStack([]); goNode([c.node], insetRef.current, c.zoom ?? 1.25) }
    }
  }
  useEffect(() => { if (!isCheck) api.onCommand(c => obey.current(c)) }, [])
  useEffect(() => { if (!toast) return; const i = setTimeout(() => setToast(undefined), toast.undo ? 7000 : 4200); return () => clearTimeout(i) }, [toast])

  // Playing moves on by itself, at reading speed.
  useEffect(() => {
    if (!playing) return
    const last = freeScene ? index >= steps.length - 1 : stop >= story.length - 1
    if (last) { const i = setTimeout(() => setPlaying(false), 4000); return () => clearTimeout(i) }
    const words = `${caption?.title ?? ''} ${caption?.say ?? ''} ${notes.map(n => n.text).join(' ')}`.split(/\s+/).length
    const i = setTimeout(() => move(1), Math.max(4200, 1600 + words * 290))
    return () => clearTimeout(i)
  }, [playing, index, stop, freeScene])
  // Following goes where the work is.
  const liveNode = board?.nodes.find(n => n.state === 'waiting' || n.state === 'working')?.id
  useEffect(() => { if (!follow || !presenting || !liveNode) return; const i = story.findIndex(s => s.node === liveNode); if (i >= 0) goStop(i) }, [follow, liveNode, presenting])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const typing = (e.composedPath()[0] as HTMLElement).matches?.('input, textarea')
      if (e.key === 'Escape') { if (typing) (document.activeElement as HTMLElement)?.blur(); else if (shelf) setShelf(false); else if (stack.length && freeScene) back(); else if (selected) setSelected(undefined); else if (presenting) change('overview'); return }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(e.key) && (freeScene || presenting)) { e.preventDefault(); setPlaying(false); setFollow(false); move(e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : -1) }
      else if (e.key === 'f' || e.key === '0') fit()
      else if (e.key === '1') change('overview')
      else if (e.key === '2') change('presentation')
      else if (e.key === '+' || e.key === '=') cam.zoomAt(innerWidth / 2, innerHeight / 2, 1.2)
      else if (e.key === '-') cam.zoomAt(innerWidth / 2, innerHeight / 2, 1 / 1.2)
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  })
  // The controls step aside while someone watches full screen.
  useEffect(() => {
    let i: ReturnType<typeof setTimeout>, told = 0
    const wake = () => { setIdle(false); clearTimeout(i); i = setTimeout(() => setIdle(true), 2600); if (Date.now() - told > 1500) { told = Date.now(); act({ type: 'active' }) } }
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const
    events.forEach(e => addEventListener(e, wake, { passive: true })); wake()
    return () => { clearTimeout(i); events.forEach(e => removeEventListener(e, wake)) }
  }, [])

  if (!board) return <Words.Provider value={t}><div className="app empty" style={varsOf(EMPTY)}><div className="titlebar" /><div className="hello"><h1>{t.noBoards}</h1><p>{t.noBoardsText}</p></div></div></Words.Provider>
  const { look } = board, progress = progressOf(board), full = size.h >= screen.height - 2
  const node = board.nodes.find(n => n.id === selected)
  const stripItems: StripItem[] = freeScene ? steps.map((s, i) => ({ id: String(i), title: s.title })) : story.map(s => { const n = board.nodes.find(x => x.id === s.node); return { id: s.id, title: s.title, chapter: s.chapter, color: board.tracks.find(x => x.id === n?.track)?.color, state: n?.state } })
  const views: ViewId[] = ['overview', 'presentation', ...board.views]
  const pickedPart = scene && (scene.kind === 'map' || scene.kind === 'flow') ? scene.parts.find(p => p.id === picked) : undefined

  if (stage.mini && !only) {
    const n = board.nodes.find(x => x.state === 'waiting') ?? board.nodes.find(x => x.state === 'working')
    return <Words.Provider value={t}><div className="app mini" style={varsOf(look)}>
      <Backdrop layers={look.backdrop} cam={cam} progress={progress} />
      <header className="titlebar"><b className="boardname">{board.title}</b></header>
      <main>
        <h2>{n?.title ?? t.ofDone(board.nodes.filter(x => x.state === 'done').length, board.nodes.length)}</h2>
        <p>{n ? n.now ?? t.states[n.state] : t.idle}</p>
        <div className="meter"><i style={{ transform: `scaleX(${progress})` }} /></div>
        <button className="button" onClick={() => act({ type: 'mini', on: false })}><Icon name="full" />{t.restore}</button>
      </main>
      <Asks board={board} />
    </div></Words.Provider>
  }

  return (
    <Words.Provider value={t}>
      <div className={`app ${full && presenting && idle ? 'idle' : ''} ${narrow ? 'narrow' : ''}`} style={varsOf(look)} data-view={view} data-inside={!!scene} data-caption={!!caption?.title} data-look={look.node} data-face={look.type.display}>
        <Backdrop layers={look.backdrop} cam={cam} progress={progress} />
        {(view === 'overview' || presenting) && <World board={board} cam={cam} selected={selected} highlight={presenting && current?.node && !scene ? [current.node, ...(current.frame ?? [])] : highlight} fade={!!scene} onSelect={id => { if (presenting) { const i = story.findIndex(s => s.node === id); if (i >= 0) goStop(i) } else select(id) }} onOpen={(id, from) => { const n = board.nodes.find(x => x.id === id); if (n?.scene) open({ scene: n.scene, from }) }} />}
        {view === 'timeline' && <TimelineView board={board} onSelect={select} />}
        {view === 'agents' && <AgentsView board={board} onSelect={select} />}
        {top && scene && <SceneStage key={`${stack.length}-${top.scene}`} board={board} opened={top} index={index} inset={inset} picked={picked} onPick={id => setPicked(id === picked ? undefined : id)} onOpen={o => open(o, true)} {...(onProblem ? { onProblem } : {})} />}

        <header className="titlebar">
          <button className="skybutton" onClick={() => setShelf(true)} aria-label={t.boards} title={t.boards}><Icon name="shelf" /></button>
          <b className="boardname">{board.title}</b>
          <div className="views" role="tablist">{views.map(v => <button key={v} role="tab" aria-selected={v === view} onClick={() => change(v)}>{t[v as 'overview']}</button>)}</div>
          <span className="tools">
            <button className="skybutton" aria-pressed={stage.hold} onClick={() => act({ type: 'hold', on: !stage.hold })} title={stage.hold ? t.holdOn : t.hold} aria-label={t.hold}><Icon name="still" /></button>
            <button className="skybutton" onClick={() => act({ type: 'mini', on: true })} title={t.mini} aria-label={t.mini}><Icon name="mini" /></button>
            <button className="skybutton" onClick={() => act({ type: 'fullscreen', on: !full })} title={t.full} aria-label={t.full}><Icon name="full" /></button>
          </span>
        </header>

        {stack.length > 0 && freeScene && <nav className="trail" aria-label={t.back}>
          <button className="button" onClick={back}><Icon name="left" />{stack.length > 1 ? board.scenes[stack.at(-2)!.scene]?.title ?? t.back : presenting ? current?.title ?? t.back : t.overview}</button>
        </nav>}
        {caption?.title && <section className="caption" key={`${top?.scene ?? ''}-${freeScene ? index : stop}`}><h1>{caption.title}</h1>{caption.say && <p>{caption.say}</p>}
          {pickedPart?.text && <p className="partnote"><b>{pickedPart.title}. </b>{pickedPart.text}</p>}
          {presenting && !scene && current?.node && board.nodes.find(n => n.id === current.node)?.scene && board.scenes[board.nodes.find(n => n.id === current.node)!.scene!] && <button className="button" onClick={() => open({ scene: board.nodes.find(n => n.id === current.node)!.scene!, from: centerOf(current.node!) })}><Icon name="inside" />{t.openScene}</button>}
        </section>}
        {notes.length > 0 && !narrow && <Margin notes={notes} board={board} />}
        {hasStrip && <Strip items={stripItems} at={freeScene ? index : stop} playing={playing} onPlay={() => setPlaying(!playing)} onGo={i => { setPlaying(false); setFollow(false); if (freeScene) goStep(i); else goStop(i) }} extra={presenting && !freeScene && board.live ? <button className="iconbutton" aria-pressed={follow} onClick={() => setFollow(!follow)} title={follow ? t.following : t.follow} aria-label={t.follow}><Icon name="follow" /></button> : undefined} />}

        {view === 'overview' && !scene && board.nodes.length > 0 && <>
          {!stage.hidden.includes('progress') && <Progress board={board} onSelect={select} />}
          <div className="corner">
            {key && <ul className="panel key">{STATES.map(s => <li key={s} data-state={s}><i><Icon name={STATE_ICON[s]} size={13} /></i>{t.states[s]}</li>)}</ul>}
            {!stage.hidden.includes('minimap') && !narrow && !node && <div className="panel map"><MiniMap board={board} cam={cam} /></div>}
            {!node && <div className="row">{!stage.hidden.includes('legend') && <button className="button" aria-pressed={key} onClick={() => setKey(!key)}><Icon name="key" />{t.key}</button>}<button className="button" onClick={() => fit()}><Icon name="fit" />{t.fit}</button></div>}
          </div>
          {node && <Inspector board={board} node={node} onClose={() => setSelected(undefined)} onOpen={() => open({ scene: node.scene!, from: centerOf(node.id) })} />}
        </>}
        {!board.nodes.length && <div className="hello"><h1>{t.emptyTitle}</h1><p>{t.emptyText}</p></div>}
        {stage.panels.map(p => <section key={p.id} className={`panel agentpanel ${p.side}`} style={p.size ? { [p.side === 'bottom' ? 'height' : 'width']: p.size } : undefined}><h2>{p.title}</h2><Sealed src={`diorama://scene/${board.id}/p/${p.id}?v=${p.html.length}`} title={p.title} /></section>)}
        {shelf && <Shelf items={snap.shelf} current={board.id} onClose={() => setShelf(false)} />}
        {toast && <div className="toast panel" key={toast.n} role="status"><span>{toast.text}</span>{toast.undo && <button className="textbutton" onClick={() => { act({ type: 'undo' }); setToast(undefined) }}>{t.undo}</button>}</div>}
        {!only && <Asks board={board} />}
        {stage.css && <style>{stage.css}</style>}
      </div>
    </Words.Provider>
  )
}
const EMPTY: Look = { name: '', palette: { surface: '#FFFFFF', ink: '#17324A', muted: '#52687A', onSky: '#17324A', accent: '#C2452D' }, type: { display: 'hanken', body: 'hanken' }, node: 'card', edge: 'curve', traveller: 'none', corner: 14, backdrop: [] }
function centerOf(node: string): { x: number; y: number } | undefined {
  const r = document.querySelector(`[data-node="${CSS.escape(node)}"] .mark`)?.getBoundingClientRect()
  return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
