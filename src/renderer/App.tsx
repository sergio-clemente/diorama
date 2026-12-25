import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { inkOn, luminance } from '../shared/color'
import { choicesOf } from '../shared/decisions'
import { doubtsOf } from '../shared/doubts'
import { beatsOf, boardAt, newsSince } from '../shared/history'
import { notesAt, pagesOf, stateOf, storyOf } from '../shared/journeys'
import { progressOf } from '../shared/model'
import { FONTS, STATES, type Board, type DrawJob, type Look, type Snapshot, type StageCommand, type ViewId } from '../shared/types'
import { act, api, calm, isCheck } from './bridge'
import { Camera, type Inset } from './camera'
import { Backdrop } from './looks/Backdrop'
import { Sealed } from './scenes/Others'
import { SceneStage, type Opened } from './scenes/SceneStage'
import { STRINGS, Words } from './strings'
import { Asks } from './ui/Asks'
import { Icon, STATE_ICON } from './ui/icons'
import { BoardMenu } from './ui/BoardMenu'
import { Journeys } from './ui/Journeys'
import { Lightbox, picturesOf } from './ui/Results'
import { Find, Menu } from './ui/Menu'
import { Atlas, Decisions } from './views/Atlas'
import { Newsletter, Replay, type Replaying } from './ui/Replay'
import { Inspector, Margin, Progress, Shelf, Strip, type StripItem } from './ui/Panels'
import { useSounds } from './ui/sounds'
import { useVoice } from './ui/voice'
import { AgentsView, TimelineView, useNow } from './views/Lists'
import { MiniMap, World, boxOf, frameOf, mapAbove, placesOf, reachOf, ringBox } from './views/World'
import { CalendarView, LoopPanel, RoundRow } from './ui/Loops'
import { countOf, hasDates } from '../shared/loops'

const STATE_COLORS = { planned: '#8E95B8', working: '#1F74D1', waiting: '#C26A00', blocked: '#A2456B', done: '#14806A', failed: '#C22F3D', skipped: '#7B8099' }
export function varsOf(look: Look): React.CSSProperties {
  const p = look.palette
  return {
    '--surface': p.surface, '--ink': p.ink, '--muted': p.muted, '--on-sky': p.onSky, ...(luminance(p.onSky) < 0.3 ? { '--tag': p.surface, '--rest': p.surface, '--rest-solid': p.surface, '--rest-line': p.muted, '--veil': p.surface } : { '--tag': p.onSky, '--rest': `color-mix(in srgb, ${p.ink} 62%, transparent)`, '--rest-solid': `color-mix(in srgb, ${p.ink} 86%, ${p.onSky})`, '--rest-line': p.surface, '--veil': p.ink }), '--accent': p.accent, '--part': p.part ?? p.accent, '--on-accent': inkOn(p.accent, p.ink, p.surface), '--corner': `${look.corner}px`, '--pace': look.pace ?? 1,
    ...(look.ring?.fill || look.ground ? { '--ring-fill': look.ring?.fill ?? p.surface } : {}), ...(look.ring?.ink ? { '--ring-ink': look.ring.ink } : {}),
    '--display': `${FONTS[look.type.display]}, system-ui, sans-serif`, '--body': `${FONTS[look.type.body]}, system-ui, sans-serif`,
    ...Object.fromEntries(STATES.map(s => [`--state-${s}`, p.states?.[s] ?? STATE_COLORS[s]])),
  } as React.CSSProperties
}
export function App({ snap, only, onProblem }: { snap: Snapshot; only?: Omit<DrawJob, 'snapshot'>; onProblem?: (t: string) => void }) {
  const { board: whole, stage } = snap, t = STRINGS[snap.strings]
  const cam = useMemo(() => new Camera(), [whole?.id])
  // One journey is on the page at a time. It is the one the reader chose, or else the one that needs them.
  const pages = useMemo(() => (whole ? pagesOf(whole) : []), [whole])
  const [chosen, setChosen] = useState<{ board: string; id: string; first?: string | undefined }>()
  const mine = chosen?.board === whole?.id ? chosen : undefined
  const page = pages.find(p => p.id === (mine?.id ?? only?.journey)) ?? pages.find(p => p.board.nodes.some(n => n.id === mine?.first))
    ?? (['waiting', 'working', 'planned'] as const).map(s => pages.find(p => stateOf(p.board.nodes) === s)).find(Boolean) ?? pages[0]
  const board = page?.board ?? whole, many = pages.length > 1, at = page ? pages.indexOf(page) : 0
  useEffect(() => { if (whole && page?.board.nodes.length) setChosen({ board: whole.id, id: page.id, first: page.board.nodes[0]!.id }) }, [whole?.id, page?.id, !page?.board.nodes.length])
  const [view, setView] = useState<ViewId>(only?.view ?? 'overview')
  const [stack, setStack] = useState<Opened[]>(only?.scene ? [{ scene: only.scene }] : [])
  /** Whether the open scene belongs to the current stop of the presentation, or the reader opened it. */
  const [byStop, setByStop] = useState(false)
  const [index, setIndex] = useState(0), [stop, setStop] = useState(0)
  const [selected, setSelected] = useState<string>(), [picked, setPicked] = useState<string>()
  const [highlight, setHighlight] = useState<string[]>([])
  const [playing, setPlaying] = useState(false), [follow, setFollow] = useState(false)
  const [shelf, setShelf] = useState(false), [finding, setFinding] = useState(false), [key, setKey] = useState(false), [idle, setIdle] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: boolean | undefined; show?: boolean | undefined; n: number }>()
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  /** The pictures of a step, opened large. */
  const [viewing, setViewing] = useState<{ node: string; i: number }>()
  const boardRef = useRef(board)
  /** Where the reader is, known at once: two quick presses are two steps. */
  const here = useRef({ stop: 0, index: 0 })
  boardRef.current = board
  useEffect(() => { here.current.index = index }, [index, stack])

  const story = useMemo(() => (board ? storyOf(board, many) : []), [board, many])
  // The board as it was, while the reader goes back through the work.
  const [replay, setReplay] = useState<Replaying>(), [arranging, setArranging] = useState(false)
  const beats = useMemo(() => (board ? beatsOf(board, replay?.since) : []), [board, replay?.since])
  const beat = replay && beats[Math.min(replay.i, beats.length - 1)]
  const shown = useMemo(() => (board && replay ? boardAt(board, beat ? beat.at : beats[0] ? beats[0].at - 1 : Date.now()) : board), [board, !!replay, beat])
  // What happened while they were away.
  const [since, setSince] = useState<number>()
  const fresh = useMemo(() => new Set(beat ? beat.what.map(w => w.node) : whole && since !== undefined && !replay ? newsSince(whole, since).map(n => n.node.id) : []), [whole, since, beat, !!replay])
  // Steps whose state may no longer be true say so.
  const minute = Math.floor(useNow(!!whole?.live && !only) / 30_000)
  const doubts = useMemo(() => new Map(!whole || replay || only ? [] : doubtsOf(whole, Date.now()).flatMap(d => [[d.node, d.why === 'quiet' ? t.quietFor(Math.round((Date.now() - d.since) / 60_000)) : t.doubts[d.why]!], [`${d.node} why`, d.why]] as [string, string][])), [whole, !!replay, minute, t])

  const top = stack.at(-1), scene = top && board?.scenes[top.scene], steps = scene?.steps ?? []
  const presenting = view === 'presentation', narrow = size.w < 980
  const current = story[Math.min(stop, story.length - 1)]
  const freeScene = !!scene && !(presenting && byStop && stack.length === 1)
  const step = steps[index]
  const caption = freeScene ? { title: step?.title ?? scene.title, say: step?.text ?? scene.text } : presenting ? { title: current?.title, say: current?.say } : null
  const notes = board && (scene || presenting) ? notesAt(board, scene ? { scene: scene.id, step: index, picked } : { node: current?.node ?? current?.loop }) : []
  const hasPages = many && !freeScene && !['agents', 'atlas', 'calendar', 'decisions'].includes(view), bar = hasPages ? 46 : 0
  const hasStrip = presenting || !!replay || (freeScene && steps.length > 1)
  const inset: Inset = {
    left: caption && !narrow ? 430 : 36, right: (notes.length && !narrow ? 340 : 36) + (!scene && !presenting && selected && !narrow ? 380 : 0),
    top: 72 + bar, bottom: (hasStrip ? 142 : 40) + (caption && narrow ? 170 : 0),
  }

  // The map keeps clear of the agent's own panels.
  const taken = (side: string, or: number) => Math.max(0, ...stage.panels.filter(p => p.side === side).map(p => (p.size ?? or) + 20))
  const room: Inset = { left: 60 + taken('left', 340), right: 60 + taken('right', 340), top: 84 + bar, bottom: Math.max(150, 50 + taken('bottom', 220)) }
  const roomRef = useRef(room)
  roomRef.current = room
  const fit = useCallback((quick?: boolean) => {
    const b = boardRef.current; if (!b) return
    const v = cam.frame(frameOf(b), roomRef.current)
    if (quick) cam.set(v); else void cam.fly(v)
    cam.touched = false
  }, [cam])
  const goNode = useCallback((ids: string[], where: Inset, maxK = 1.25) => {
    const b = boardRef.current; if (!b) return
    const at = placesOf(b), p = ids.map(i => at.get(i)).filter(q => !!q)
    if (!p.length) return
    const box = boxOf(p, b)
    void cam.fly(cam.frame({ x: box.x - 130, y: box.y - 100, w: box.w + 260, h: box.h + 200 }, where, maxK))
    cam.touched = true
  }, [cam])

  /** Moves only as far as it must: a step already in clear view stays where the reader pressed it. */
  const reveal = useCallback((id: string) => {
    const b = boardRef.current, p = b && placesOf(b).get(id); if (!p) return
    const k = Math.max(0.8, cam.view.k), right = innerWidth < 980 ? 0 : 400
    const s = { x: (p.x - cam.view.x) * k + cam.width / 2, y: (p.y - cam.view.y) * k + cam.height / 2 }, r = reachOf(b), half = r.side * k
    const to = { x: Math.max(24 + half, Math.min(cam.width - right - 24 - half, s.x)), y: Math.max(roomRef.current.top - 14 + r.up * k, Math.min(cam.height - 40 - r.down * k, s.y)) }
    if (k === cam.view.k && Math.hypot(to.x - s.x, to.y - s.y) < 2) return
    void cam.fly({ k, x: cam.view.x + (s.x - to.x) / k, y: cam.view.y + (s.y - to.y) / k }, 0.45)
    cam.touched = true
  }, [cam])
  const insetRef = useRef(inset)
  insetRef.current = inset

  // A board that opens, or whose plan grows before anyone touched the camera, is shown whole.
  useEffect(() => { setStack(only?.scene ? [{ scene: only.scene }] : []); setSelected(undefined); setStop(0); setIndex(0); setReplay(undefined); setArranging(false); setSince(undefined); setViewing(undefined); stops.current.clear(); if (only?.stop === undefined) requestAnimationFrame(() => fit(true)) }, [whole?.id])
  useEffect(() => { if (!cam.touched && !presenting) fit(!board?.nodes.length || isCheck) }, [board?.nodes.length, board?.loops?.length, board?.look.node, board?.look.tilt, size.w, size.h, room.left, room.right, room.bottom])
  useEffect(() => { const f = () => setSize({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])

  /** The stop each journey was left at. */
  const stops = useRef(new Map<string, number>())
  const goStop = useCallback((i: number) => {
    const s = story[Math.max(0, Math.min(story.length - 1, i))]; if (!s) return
    here.current.stop = story.indexOf(s)
    setStop(here.current.stop); setPicked(undefined)
    if (page) stops.current.set(page.id, here.current.stop)
    if (s.scene && boardRef.current?.scenes[s.scene]) {
      setStack(old => (old.length === 1 && old[0]!.scene === s.scene ? old : [{ scene: s.scene!, from: s.node ? centerOf(s.node) : undefined }]))
      setByStop(true); setIndex(s.step ?? 0)
    } else {
      setStack([]); setByStop(false)
      const ids = s.frame?.length ? s.frame : s.node ? [s.node] : [], round = s.loop && boardRef.current ? ringBox(boardRef.current, s.loop) : undefined
      const w = { ...insetRef.current, left: innerWidth < 980 ? 36 : 440, right: innerWidth < 980 ? 36 : 340, bottom: innerWidth < 980 ? 320 : 150 }
      if (round) { void cam.fly(cam.frame(round, w, 1.1)); cam.touched = true }
      else if (ids.length) goNode(ids, w)
      else { const b = boardRef.current!; void cam.fly(cam.frame(frameOf(b), { ...w, right: 50 })) }
    }
  }, [story, goNode, cam, page?.id])
  const change = useCallback((v: ViewId) => {
    setReplay(undefined); setArranging(false)
    setView(v); setPlaying(false); setStack([]); setByStop(false); setPicked(undefined); setSelected(undefined); setHighlight([])
    if (v === 'overview') fit()
  }, [fit])
  useEffect(() => {
    if (only?.stop === -1) { setStack([]); cam.set(cam.frame(frameOf(boardRef.current!), { left: 440, right: 50, top: 72, bottom: 60 })) }
    else if (presenting) goStop(only ? only.stop ?? 0 : stop)
  }, [presenting])

  const open = useCallback((o: Opened, deeper = false) => { setStack(old => (deeper ? [...old, o] : [o])); setIndex(0); setPicked(undefined); setByStop(false) }, [])
  const back = useCallback(() => { setStack(old => old.slice(0, -1)); setIndex(0); setPicked(undefined) }, [])

  // Turning to another journey. What should happen there waits until its page is drawn.
  const live = useRef({ goStop, presenting })
  live.current = { goStop, presenting }
  const turned = useRef<{ board?: string | undefined; id?: string | undefined; way: number; /** The page is being changed right now. */ out?: boolean; then?: (() => void) | undefined }>({ way: 0 })
  /** The map that goes leaves its picture behind for a moment, so that the two can pass each other. */
  const leave = useCallback((el: HTMLElement) => {
    const { out, way } = turned.current, app = el.parentElement
    app?.querySelectorAll(':scope > .leaving').forEach(x => x.remove())
    if (!out || !app || calm() || app.dataset.turn === 'none') return
    const ghost = el.cloneNode(true) as HTMLElement
    for (const x of ghost.querySelectorAll('[data-node], [data-target], [data-from]')) for (const k of ['data-node', 'data-target', 'data-from', 'data-to']) x.removeAttribute(k)
    ghost.classList.remove('turned'); ghost.classList.add('leaving'); ghost.inert = true; ghost.style.setProperty('--from', String(way))
    ghost.addEventListener('animationend', e => { if (e.target === ghost) ghost.remove() })
    el.after(ghost)
  }, [])
  const turn = (id: string | undefined, then?: () => void) => {
    const to = pages.findIndex(p => p.id === id)
    if (to < 0 || to === at) return then?.()
    setReplay(undefined)
    turned.current.way = to > at ? 1 : -1; turned.current.out = true; turned.current.then = then
    if (!then) { setPlaying(false); setFollow(false) }
    setStack([]); setByStop(false); setPicked(undefined); setSelected(undefined); setHighlight([])
    cam.touched = true
    setChosen({ board: whole!.id, id: pages[to]!.id, first: pages[to]!.board.nodes[0]?.id })
  }
  useEffect(() => {
    const was = turned.current, same = was.board === whole?.id
    if (same && was.id === page?.id) return
    was.board = whole?.id; was.id = page?.id; was.out = false
    if (!same) { was.way = 0; return }
    const then = was.then, left = stops.current.get(page?.id ?? '') ?? 0
    was.then = undefined
    here.current.stop = left; setStop(left)
    cam.stop(); fit(true)
    if (then) then()
    else if (live.current.presenting) live.current.goStop(left)
  }, [whole?.id, page?.id])
  const homeOf = (node?: string) => pages.find(p => p.board.nodes.some(n => n.id === node))?.id
  const select = (id: string) => turn(homeOf(id), () => { setSelected(id); setStack([]); setView('overview'); reveal(id) })
  const selectLoop = (id: string) => turn(homeOf(whole?.loops?.find(l => l.id === id)?.steps[0]), () => {
    setSelected(`loop:${id}`); setStack([]); setView('overview')
    const box = boardRef.current && ringBox(boardRef.current, id)
    if (box && innerWidth >= 980 && (cam.toScreen({ x: box.x + box.w, y: 0 }).x > cam.width - 400 || cam.toScreen({ x: box.x, y: 0 }).x < 10)) { void cam.fly(cam.frame(box, { left: 40, right: 420, top: roomRef.current.top, bottom: 60 }, Math.max(0.8, cam.view.k)), 0.45); cam.touched = true }
  })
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
    if (c.do === 'stop') {
      const all = pages.map(p => storyOf(p.board, many).findIndex(s => s.id === c.stop)), to = all[at]! >= 0 ? at : all.findIndex(i => i >= 0)
      if (!presenting) setView('presentation')
      if (to >= 0) turn(pages[to]!.id, () => setTimeout(() => live.current.goStop(all[to]!), 30))
    }
    if (c.do === 'news') setSince(old => old ?? c.since)
    if (c.do === 'highlight') turn(c.nodes.some(n => homeOf(n) === page?.id) ? page?.id : homeOf(c.nodes[0]), () => setHighlight(c.nodes))
    if (c.do === 'toast') setToast({ text: c.text, undo: c.undo, show: c.show, n: Date.now() })
    if (c.do === 'go') {
      const there = c.node ?? whole?.nodes.find(n => n.scene === c.scene && c.scene)?.id
      if (c.scene && board?.scenes[c.scene]) turn(homeOf(there), () => { open({ scene: c.scene!, from: c.node ? centerOf(c.node) : undefined }); setIndex(c.step ?? 0) })
      else if (c.loop && whole?.loops?.some(l => l.id === c.loop)) turn(homeOf(whole.loops.find(l => l.id === c.loop)!.steps[0]), () => { setStack([]); const b = boardRef.current && ringBox(boardRef.current, c.loop!); if (b) { void cam.fly(cam.frame(b, roomRef.current, c.zoom ?? 1.1)); cam.touched = true } })
      else if (c.node) turn(homeOf(c.node), () => { setStack([]); goNode([c.node!], insetRef.current, c.zoom ?? 1.25) })
      else if (c.journey && c.journey !== page?.id) turn(c.journey)
      else if (c.fit || c.journey) { setStack([]); if (presenting) goStop(0); else fit() }
    }
  }
  useEffect(() => { if (!isCheck) api.onCommand(c => obey.current(c)) }, [])
  useEffect(() => { if (!toast) return; const i = setTimeout(() => setToast(undefined), toast.undo || toast.show ? 7000 : 4200); return () => clearTimeout(i) }, [toast])

  useSounds(whole, snap.settings.sounds && !only)
  const spoken = caption?.title && hasStrip ? `${caption.title}. ${caption.say ?? ''}` : undefined
  const { read, mute } = useVoice(spoken, snap.settings.voice && !only, snap.strings), aloud = snap.settings.voice && !mute && !!spoken
  // Silence is explained, once.
  const toldMute = useRef(false)
  useEffect(() => { if (!snap.settings.voice) toldMute.current = false; else if (mute && spoken && !toldMute.current) { toldMute.current = true; setToast({ text: t.noVoice, n: Date.now() }) } }, [snap.settings.voice, mute, !spoken])
  // Playing moves on by itself, at reading speed, or when the voice has finished.
  useEffect(() => {
    if (!playing || (aloud && read !== spoken)) return
    const last = freeScene ? index >= steps.length - 1 : stop >= story.length - 1
    if (last) { const i = setTimeout(() => setPlaying(false), 4000); return () => clearTimeout(i) }
    const words = `${caption?.title ?? ''} ${caption?.say ?? ''} ${notes.map(n => n.text).join(' ')}`.split(/\s+/).length
    const i = setTimeout(() => move(1), aloud ? 1100 : Math.max(4200, 1600 + words * 290))
    return () => clearTimeout(i)
  }, [playing, index, stop, freeScene, aloud, read === spoken])
  // Following goes where the work is.
  const isLive = (n: Board['nodes'][number]) => n.state === 'waiting' || n.state === 'working'
  const liveNode = (board?.nodes.find(isLive) ?? whole?.nodes.find(isLive))?.id
  useEffect(() => {
    if (!follow || !presenting || !liveNode) return
    const home = pages.find(p => p.id === homeOf(liveNode)), i = home ? storyOf(home.board, many).findIndex(s => s.node === liveNode) : -1
    if (i >= 0) turn(home!.id, () => live.current.goStop(i))
  }, [follow, liveNode, presenting])

  const views: ViewId[] = ['overview', 'presentation', ...(many ? ['atlas' as const] : []), ...(whole?.views ?? []), ...(whole && hasDates(whole) ? ['calendar' as const] : []), ...(whole && choicesOf(whole).length ? ['decisions' as const] : [])]
  // A page with nothing left to show is left.
  useEffect(() => { if (view === 'atlas' && !many) change('overview') }, [view, many])
  const press = useRef((_: KeyboardEvent) => {})
  press.current = e => {
    if (viewing) {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, count = picturesOf(whole?.nodes.find(n => n.id === viewing.node)).length
      if (e.key === 'Escape') setViewing(undefined)
      else if (d && !(e.target as HTMLElement).matches?.('input')) setViewing({ ...viewing, i: Math.max(0, Math.min(count - 1, viewing.i + d)) })
      return
    }
    const typing = (e.composedPath()[0] as HTMLElement).matches?.('input:not([type=range]), textarea, select')
    if (e.key === 'Escape') { if (typing) (document.activeElement as HTMLElement)?.blur(); else if (shelf) setShelf(false); else if (stack.length && freeScene) back(); else if (replay) setReplay(undefined); else if (arranging) setArranging(false); else if (selected) setSelected(undefined); else if (presenting) change('overview'); return }
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') { e.preventDefault(); setFinding(true); return }
    if (!typing && (e.ctrlKey || e.metaKey) && e.key === 'z') { act({ type: 'undo' }); return }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return
    if (replay && ['ArrowRight', 'ArrowLeft'].includes(e.key) && !e.shiftKey) { e.preventDefault(); setReplay({ ...replay, playing: false, i: Math.max(-1, Math.min(beats.length - 1, replay.i + (e.key === 'ArrowRight' ? 1 : -1))) }); return }
    if (arranging && e.shiftKey === false && e.key.startsWith('Arrow')) return
    if (e.shiftKey && many && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); turn(pages[at + (e.key === 'ArrowRight' ? 1 : -1)]?.id); return }
    if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(e.key) && (freeScene || presenting)) { e.preventDefault(); setPlaying(false); setFollow(false); move(e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : -1) }
    else if (e.key === 'f' || e.key === '0') fit()
    else if (e.key === '/') { e.preventDefault(); setFinding(true) }
    else if (/^[1-7]$/.test(e.key) && views[Number(e.key) - 1]) change(views[Number(e.key) - 1]!)
    else if (e.key === '+' || e.key === '=') cam.zoomAt(innerWidth / 2, innerHeight / 2, 1.2)
    else if (e.key === '-') cam.zoomAt(innerWidth / 2, innerHeight / 2, 1 / 1.2)
  }
  // One listener for good: a new one for each drawing would miss the key that wakes the controls.
  useEffect(() => { const down = (e: KeyboardEvent) => press.current(e); addEventListener('keydown', down); return () => removeEventListener('keydown', down) }, [])
  // The controls step aside while someone watches full screen.
  useEffect(() => {
    let i: ReturnType<typeof setTimeout>, told = 0
    const wake = () => { setIdle(false); clearTimeout(i); i = setTimeout(() => setIdle(true), 2600); if (Date.now() - told > 1500) { told = Date.now(); act({ type: 'active' }) } }
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const
    events.forEach(e => addEventListener(e, wake, { passive: true })); i = setTimeout(() => setIdle(true), 2600)
    return () => { clearTimeout(i); events.forEach(e => removeEventListener(e, wake)) }
  }, [])

  const startReplay = (from: number) => { setSelected(undefined); setArranging(false); setSince(undefined); setReplay({ since: from, i: -1, playing: true }); if (!cam.touched) fit() }
  if (!board || !whole || !shown) return <Words.Provider value={t}><div className="app empty" style={varsOf(EMPTY)}><div className="titlebar" /><div className="hello"><h1>{t.noBoards}</h1><p>{t.noBoardsText}</p></div></div></Words.Provider>
  const { look } = whole, progress = progressOf(whole), full = size.h >= screen.height - 2
  const node = board.nodes.find(n => n.id === selected), loop = selected?.startsWith('loop:') ? board.loops?.find(l => `loop:${l.id}` === selected) : undefined
  const round = presenting && !scene && current?.loop ? board.loops?.find(l => l.id === current.loop) : undefined
  const stripItems: StripItem[] = freeScene ? steps.map((s, i) => ({ id: String(i), title: s.title })) : story.map(s => { const n = board.nodes.find(x => x.id === s.node); return { id: s.id, title: s.title, chapter: s.chapter, color: board.tracks.find(x => x.id === (n?.track ?? board.nodes.find(y => y.id === board.loops?.find(l => l.id === s.loop)?.steps[0])?.track))?.color, state: n?.state } })
  const inSight = narrow ? 2 : 5, tabs = views.slice(0, inSight), folded = views.slice(inSight)
  const pickedPart = scene && (scene.kind === 'map' || scene.kind === 'flow') ? scene.parts.find(p => p.id === picked) : undefined

  if (stage.mini && !only) {
    const n = whole.nodes.find(x => x.state === 'waiting') ?? whole.nodes.find(x => x.state === 'working')
    return <Words.Provider value={t}><div className="app mini" style={varsOf(look)}>
      <Backdrop layers={look.backdrop} cam={cam} progress={progress} />
      <header className="titlebar"><b className="boardname">{board.title}</b></header>
      <main>
        <h2>{n?.title ?? t.ofDone(countOf(whole).done, countOf(whole).all)}</h2>
        <p>{n ? n.now ?? t.states[n.state] : t.idle}</p>
        <div className="meter"><i style={{ transform: `scaleX(${progress})` }} /></div>
        <button className="button" onClick={() => act({ type: 'mini', on: false })}><Icon name="full" />{t.restore}</button>
      </main>
      <Asks board={whole} />
    </div></Words.Provider>
  }

  // For a picture: the map or the scene, with nothing of the interface.
  if (only?.bare) return <Words.Provider value={t}><div className="app bare" style={varsOf(look)} data-view={view} data-inside={!!scene} data-caption={only.bare === 'plain'} data-look={look.node} data-face={look.type.display}>
    <Backdrop layers={look.backdrop} cam={cam} progress={progress} />
    <World board={board} cam={cam} highlight={only.stop !== undefined && only.stop >= 0 && !scene ? lightOf(board, current) : []} fade={!!scene} onSelect={() => undefined} onOpen={() => undefined} />
    {top && scene && <SceneStage board={board} opened={top} index={index} inset={inset} picked={undefined} onPick={() => undefined} onOpen={() => undefined} />}
    {only.bare === 'titled' && <header className="name"><h1>{whole.title}</h1>{many && page?.title && <p>{page.title}</p>}</header>}
  </div></Words.Provider>

  return (
    <Words.Provider value={t}>
      <div className={`app ${full && presenting && idle ? 'idle' : ''} ${narrow ? 'narrow' : ''}`} style={varsOf(look)} data-view={view} data-pages={hasPages} data-arranging={arranging} data-map-above={mapAbove(board) || undefined} data-inside={!!scene} data-caption={!!caption?.title} data-look={look.node} data-turn={look.turn ?? 'slide'} data-face={look.type.display}>
        <Backdrop layers={look.backdrop} cam={cam} progress={progress} />
        {(view === 'overview' || presenting) && <World key={page?.id} from={turned.current.way} onLeave={leave} board={shown} fresh={fresh} doubts={doubts} {...(arranging ? { onPlace: (id: string, to: { col: number; row: number }) => act({ type: 'edit', edit: { do: 'place', node: id, at: to } }), onNoRoom: () => setToast({ text: t.noRoom, n: Date.now() }) } : {})} cam={cam} selected={selected} onLoop={id => { const i = presenting ? story.findIndex(s => s.loop === id) : -1; if (i >= 0) goStop(i); else if (!presenting) selectLoop(id) }} highlight={presenting && !scene && lightOf(board, current).length ? lightOf(board, current) : highlight} fade={!!scene} onSelect={id => { if (presenting) { const i = story.findIndex(s => s.node === id); if (i >= 0) goStop(i) } else select(id) }} onOpen={(id, from) => { const n = board.nodes.find(x => x.id === id); if (n?.scene) open({ scene: n.scene, from }) }} />}
        {view === 'timeline' && <TimelineView board={board} onSelect={select} />}
        {view === 'atlas' && <Atlas pages={pages} current={page?.id} onGo={id => { if (id === page?.id) change('overview'); else { turn(id, () => undefined); setView('overview') } }} />}
        {view === 'calendar' && <CalendarView board={whole} now={Date.now()} onSelect={select} onLoop={selectLoop} />}
        {view === 'decisions' && <Decisions board={whole} onSelect={select} />}
        {view === 'agents' && <AgentsView board={whole} onSelect={select} />}
        {top && scene && <SceneStage key={`${stack.length}-${top.scene}`} board={board} opened={top} index={index} inset={inset} picked={picked} onPick={id => setPicked(id === picked ? undefined : id)} onOpen={o => open(o, true)} {...(onProblem ? { onProblem } : {})} />}

        <header className="titlebar">
          {!snap.shared && <button className="skybutton" onClick={() => setShelf(true)} aria-label={t.boards} title={t.boards}><Icon name="shelf" /></button>}
          <b className="boardname">{board.title}</b>
          <div className="views" role="tablist">{tabs.map(v => <button key={v} role="tab" aria-selected={v === view} onClick={() => change(v)}>{t[v as 'overview']}</button>)}
            {folded.length > 0 && <Menu label={t.moreViews} text={folded.includes(view) ? t[view as 'overview'] : t.moreViews} pressed={folded.includes(view)}>{close => folded.map(v => <button key={v} className="menuitem" aria-current={v === view || undefined} onClick={() => { close(); change(v) }}>{t[v as 'overview']}</button>)}</Menu>}</div>
          <span className="tools">
            <button className="skybutton" onClick={() => setFinding(true)} title={`${t.find} (Ctrl+F)`} aria-label={t.find}><Icon name="find" /></button>
            {!snap.shared && <><button className="skybutton" aria-pressed={stage.hold} onClick={() => act({ type: 'hold', on: !stage.hold })} title={stage.hold ? t.holdOn : t.hold} aria-label={t.hold}><Icon name="still" /></button>
            <button className="skybutton" onClick={() => act({ type: 'mini', on: true })} title={t.mini} aria-label={t.mini}><Icon name="mini" /></button></>}
            <button className="skybutton" onClick={() => act({ type: 'fullscreen', on: !full })} title={t.full} aria-label={t.full}><Icon name="full" /></button>
            {!snap.shared && <BoardMenu snap={snap} board={whole} journey={page?.id} />}
          </span>
        </header>
        {hasPages && <Journeys pages={pages} at={at} narrow={narrow} fresh={replay ? NOTHING : fresh} onGo={id => turn(id)} />}

        {stack.length > 0 && freeScene && <nav className="trail" aria-label={t.back}>
          <button className="button" onClick={back}><Icon name="left" />{stack.length > 1 ? board.scenes[stack.at(-2)!.scene]?.title ?? t.back : presenting ? current?.title ?? t.back : t.overview}</button>
        </nav>}
        {caption?.title && <section className="caption" key={`${top?.scene ?? ''}-${freeScene ? index : stop}`}><h1>{caption.title}</h1>{caption.say && <p>{caption.say}</p>}
          {round && round.past.length > 0 && <ul className="rounds">{round.past.slice(-4).map(r => <RoundRow key={r.n} board={board} loop={round} round={r} short />)}</ul>}
          {pickedPart?.text && <p className="partnote"><b>{pickedPart.title}. </b>{pickedPart.text}</p>}
          {presenting && !scene && current?.node && board.nodes.find(n => n.id === current.node)?.scene && board.scenes[board.nodes.find(n => n.id === current.node)!.scene!] && <button className="button" onClick={() => open({ scene: board.nodes.find(n => n.id === current.node)!.scene!, from: centerOf(current.node!) })}><Icon name="inside" />{t.openScene}</button>}
          {presenting && !freeScene && picturesOf(board.nodes.find(n => n.id === current?.node)).length > 0 && <button className="button" onClick={() => setViewing({ node: current!.node!, i: 0 })}><Icon name="picture" />{t.seeResults(picturesOf(board.nodes.find(n => n.id === current!.node)).length)}</button>}
          {presenting && !freeScene && stop >= story.length - 1 && pages[at + 1] && <button className="button" onClick={() => turn(pages[at + 1]!.id)}>{t.nextJourney}: {pages[at + 1]!.title ?? `${t.journey} ${at + 2}`}<Icon name="right" /></button>}
        </section>}
        {notes.length > 0 && !narrow && <Margin notes={notes} board={board} />}
        {replay && <Replay board={board} shown={shown} beats={beats} at={replay} onChange={setReplay} onClose={() => setReplay(undefined)} />}
        {arranging && <div className="panel arranging"><span>{t.arranging}</span><button className="button main" onClick={() => setArranging(false)}>{t.finish}</button></div>}
        {hasStrip && !replay && <Strip items={stripItems} at={freeScene ? index : stop} playing={playing} onPlay={() => setPlaying(!playing)} onGo={i => { setPlaying(false); setFollow(false); if (freeScene) goStep(i); else goStop(i) }} extra={<><button className="iconbutton" aria-pressed={snap.settings.voice} onClick={() => act({ type: 'setting', set: { voice: !snap.settings.voice } })} title={snap.settings.voice && mute ? t.noVoice : t.voice} aria-label={t.voice}><Icon name="voice" /></button>{presenting && !freeScene && board.live && <button className="iconbutton" aria-pressed={follow} onClick={() => setFollow(!follow)} title={follow ? t.following : t.follow} aria-label={t.follow}><Icon name="follow" /></button>}</>} />}

        {view === 'overview' && !scene && !replay && board.nodes.length > 0 && <>
          {since !== undefined && newsSince(whole, since).length ? <Newsletter board={whole} pages={pages} since={since} onSelect={select} onReplay={() => { const first = newsSince(whole, since)[0]!.node.id, home = fresh.size && board.nodes.some(n => fresh.has(n.id)) ? page?.id : homeOf(first); turn(home, () => startReplay(since)) }} onClose={() => setSince(undefined)} />
            : !stage.hidden.includes('progress') && <Progress board={board} doubts={doubts} onSelect={select} />}
          <div className="corner">
            {key && <ul className="panel key">{STATES.map(s => <li key={s} data-state={s}><i><Icon name={STATE_ICON[s]} size={13} /></i>{t.states[s]}</li>)}</ul>}
            {!stage.hidden.includes('minimap') && !narrow && !node && !loop && <div className="panel map"><MiniMap board={board} cam={cam} /></div>}
            {!node && !loop && <div className="row">{!stage.hidden.includes('legend') && <button className="button" title={t.key} aria-pressed={key} onClick={() => setKey(!key)}><Icon name="key" />{t.key}</button>}{beats.length > 1 && <button className="button" title={t.replay} onClick={() => startReplay(0)}><Icon name="replay" />{t.replay}</button>}{!board.isExample && <button className="button" title={t.arrange} aria-pressed={arranging} onClick={() => setArranging(!arranging)}><Icon name="move" />{t.arrange}</button>}<button className="button" title={t.fit} onClick={() => fit()}><Icon name="fit" />{t.fit}</button></div>}
          </div>
          {loop && <LoopPanel board={board} loop={loop} onClose={() => setSelected(undefined)} onSelect={select} />}
          {node && <Inspector board={board} pages={pages} doubt={doubts.get(node.id)} node={node} onView={i => setViewing({ node: node.id, i })} onClose={() => setSelected(undefined)} onOpen={() => open({ scene: node.scene!, from: centerOf(node.id) })} />}
        </>}
        {!board.nodes.length && <div className="hello"><h1>{t.emptyTitle}</h1><p>{t.emptyText}</p></div>}
        {stage.panels.map(p => <section key={p.id} className={`panel agentpanel ${p.side}`} style={p.size ? { [p.side === 'bottom' ? 'height' : 'width']: p.size } : undefined}><h2>{p.title}</h2><Sealed src={`diorama://scene/${board.id}/p/${p.id}?v=${p.html.length}`} title={p.title} /></section>)}
        {viewing && whole.nodes.some(n => n.id === viewing.node) && <Lightbox node={whole.nodes.find(n => n.id === viewing.node)!} at={viewing.i} onGo={i => setViewing({ ...viewing, i })} onClose={() => setViewing(undefined)} />}
        {finding && <Find board={whole} pages={pages} onSelect={select} onClose={() => setFinding(false)} />}
        {shelf && <Shelf items={snap.shelf} current={board.id} onClose={() => setShelf(false)} />}
        {toast && <div className="toast panel" key={toast.n} role="status"><span>{toast.text}</span>{toast.show && <button className="textbutton" onClick={() => { act({ type: 'reveal' }); setToast(undefined) }}>{t.inFolder}</button>}{toast.undo && <button className="textbutton" onClick={() => { act({ type: 'undo' }); setToast(undefined) }}>{t.undo}</button>}</div>}
        {!only && <Asks board={whole} />}
        {stage.css && <style>{stage.css}</style>}
      </div>
    </Words.Provider>
  )
}
const NOTHING: ReadonlySet<string> = new Set()
/** What a stop is about, on the map. */
const lightOf = (b: Board, s: Board['story'][number] | undefined): string[] => (s?.loop ? b.loops?.find(l => l.id === s.loop)?.steps ?? [] : s?.node ? [s.node, ...(s.frame ?? [])] : [])
const EMPTY: Look = { name: '', palette: { surface: '#FFFFFF', ink: '#17324A', muted: '#52687A', onSky: '#17324A', accent: '#C2452D' }, type: { display: 'hanken', body: 'hanken' }, node: 'card', edge: 'curve', traveller: 'none', corner: 14, backdrop: [] }
function centerOf(node: string): { x: number; y: number } | undefined {
  const r = document.querySelector(`[data-node="${CSS.escape(node)}"] .mark`)?.getBoundingClientRect()
  return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
