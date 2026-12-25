import { BrowserWindow, app, dialog, ipcMain, net, powerMonitor, protocol, shell } from 'electron'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isTilted } from '../shared/layout'
import { DEFAULT_LOOK, addResults, applyBoard, applyEvent, applyScene, applyUpdate, isUrgent, newBoard, newId, slug, wordsFor, type SessionEvent } from '../shared/model'
import { QUIET, doubtsOf, wordsForDoubts } from '../shared/doubts'
import { applyEdit, type Edited } from '../shared/edit'
import { newsSince, remembering } from '../shared/history'
import { notesAt, pagesOf, storyOf, type Page } from '../shared/journeys'
import { FONTS, type Ask, type Board, type DrawJob, type Edit, type Feedback, type FontKey, type Issue, type Look, type Settings, type Snapshot, type Stage, type StageCommand, type UserAction, type ViewId } from '../shared/types'
import { introduce, isTest, register } from './identity'
import { dropLook, findLook, keepLook, savedLooks } from './looks'
import { resultFile, sweepResults, takeResults } from './results'
import { HOME, dropBoard, flushBoards, getBoard, loadBoards, look as lookedAt, putBoard, seenAt, shelf, readJson, writeJson } from './store'
import { startServer, tell, type Reply } from './server'
import { pageOf, printSheets, type Sheet } from './share'
import { ORIGIN, emptyStage, guard, isInUse, noteActive, notify, openWindow, paint, prefs, restoreWindow, sealSession, setMini, shapeWindow, theWindow, windowState, type WindowState } from './window'

app.setPath('userData', path.join(HOME, 'app'))
introduce()
protocol.registerSchemesAsPrivileged([{ scheme: 'diorama', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

const SETTINGS = path.join(HOME, 'settings.json')
let settings = readJson<{ language?: 'en' | 'pt' } & Partial<Settings>>(SETTINGS) ?? {}
const say = (en: string, pt: string): string => (strings() === 'pt' ? pt : en)
let current: string | undefined
let stage: Stage = emptyStage()
const bySession = new Map<string, string>()
const undo: ({ stage: Stage; look?: { id: string; look: Board['look'] }; window: WindowState | null } | { edited: Edited })[] = []

const strings = (): 'en' | 'pt' => settings.language ?? (app.getLocale().toLowerCase().startsWith('pt') ? 'pt' : 'en')
const snapshot = (id = current): Snapshot => ({ board: getBoard(id) ?? null, stage, shelf: shelf(), strings: strings(), looks: savedLooks(), settings: { voice: settings.voice === true, sounds: settings.sounds === true } })
let queued = false
function push(): void {
  if (queued) return
  queued = true
  // Several changes in one moment are drawn once.
  setTimeout(() => { queued = false; theWindow()?.webContents.send('state', snapshot()) }, 30)
}
const command = (c: StageCommand) => theWindow()?.webContents.send('command', c)
function save(b: Board): void { putBoard(remembering(getBoard(b.id), b, Date.now())); push() }
function show(id: string): void { current = id; paint(getBoard(id) ?? null); push() }

// --- the window -----------------------------------------------------------------------------------------------------

function open(focus: boolean): void {
  const had = theWindow()
  const w = openWindow(key => {
    if (key === 'reset') resetLook()
    else if (key === 'mini') mini(!stage.mini)
    else w.setFullScreen(!w.isFullScreen())
  }, () => { paint(getBoard(current) ?? null); if (process.env.DIORAMA_HIDDEN !== '1') { if (focus) w.show(); else w.showInactive() } })
  if (had && process.env.DIORAMA_HIDDEN !== '1') { if (w.isMinimized()) w.restore(); if (focus) { w.show(); w.focus() } else w.showInactive() }
}
function mini(on: boolean): void { stage = { ...stage, mini: on }; setMini(on); push() }
function resetLook(): void {
  remember()
  stage = { ...emptyStage(), hold: stage.hold }
  setMini(false)
  const w = theWindow()
  if (w) { w.setOpacity(1); w.setAlwaysOnTop(false); w.setFullScreen(false) }
  push()
  command({ do: 'toast', text: strings() === 'pt' ? 'Aparência reposta' : 'Look reset', undo: true })
}
function remember(): void {
  const b = getBoard(current)
  undo.push({ stage, ...(b ? { look: { id: b.id, look: b.look } } : {}), window: windowState() })
  if (undo.length > 20) undo.shift()
}
function undoOne(): void {
  const u = undo.pop()
  if (!u) return
  if ('edited' in u) {
    const b = getBoard(u.edited.board.id)
    if (!b) return
    const back = u.edited.undo(b), untold = b.feedback.some(f => f.kind === 'edit' && f.state === 'queued' && f.on === u.edited.on)
    return save({ ...back, feedback: untold ? b.feedback.filter(f => !(f.kind === 'edit' && f.state === 'queued' && f.on === u.edited.on)) : tellEdit(b.feedback, u.edited.on, `The user took this change back: ${u.edited.said}`) })
  }
  const wasMini = stage.mini
  stage = { ...u.stage, hold: stage.hold }
  if (wasMini !== stage.mini) setMini(stage.mini)
  if (u.window) restoreWindow(u.window)
  const b = getBoard(u.look?.id)
  if (b && u.look) { putBoard({ ...b, look: u.look.look, feedback: b.look === u.look.look ? b.feedback : b.feedback.filter(f => !(f.kind === 'edit' && f.on === 'look' && f.state === 'queued')) }); paint(b.id === current ? { ...b, look: u.look.look } : null) }
  push()
}

// --- when the user is away ------------------------------------------------------------------------------------------

/** Away for longer than this, the person is told what changed. */
const AWAY = Number(process.env.DIORAMA_AWAY) || 90_000
function backAt(b: Board | undefined): void {
  if (!b || b.isExample) return
  const now = Date.now(), last = seenAt(b.id)
  if (last !== undefined && now - last > AWAY && newsSince(b, last).length) command({ do: 'news', since: last })
  lookedAt(b.id, now)
}
/** Someone who watches without touching anything sees what happens, too. */
setInterval(() => { const b = getBoard(current); if (b && !b.isExample && theWindow()?.isFocused() && powerMonitor.getSystemIdleTime() < 60) lookedAt(b.id, Date.now()) }, 20_000).unref()

// --- what the user does ---------------------------------------------------------------------------------------------

/** What the person changed by hand reaches the agent with its next report; it is no reason to start new work. */
const tellEdit = (all: Feedback[], on: string, text: string): Feedback[] => [...all.filter(f => !(f.kind === 'edit' && f.state === 'queued' && f.on === on)), { id: newId('f'), kind: 'edit' as const, on, text, state: 'queued' as const, at: Date.now() }].slice(-200)
const isWord = (f: Feedback): boolean => f.state === 'queued' && f.kind !== 'edit'
function deliver(b: Board, items: Feedback[], now: boolean): Board {
  if (!items.length) return b
  const ok = tell(b.session, { text: `From the Diorama board "${b.title}":\n${wordsFor(b, items)}`, now })
  const ids = new Set(items.map(f => f.id))
  return ok ? { ...b, feedback: b.feedback.map(f => (ids.has(f.id) ? { ...f, state: 'sent' as const } : f)) } : b
}
function editBoard(b: Board | undefined, e: Edit): void {
  const r = b && !b.isExample ? applyEdit(b, e, Date.now()) : null
  if (!r) return push()
  undo.push({ edited: r })
  save({ ...r.board, feedback: tellEdit(r.board.feedback, r.on, r.said) })
  if (e.do === 'board-title' && b!.id === current) paint(r.board)
  command({ do: 'toast', text: strings() === 'pt' ? 'Alterado' : 'Changed', undo: true })
}
/** Off a board that is no longer on the shelf, to the next one. */
function leave(id: string): void { if (current === id) { const next = shelf().find(s => !s.archived)?.id; if (next) return show(next); current = undefined } push() }
function act(a: UserAction): void {
  noteActive()
  const b = getBoard(current)
  switch (a.type) {
    case 'active': return backAt(b)
    case 'edit': return editBoard(b, a.edit)
    case 'shelf': {
      const it = getBoard(a.id)
      if (!it || it.isExample) return
      if (a.do === 'rename') return editBoard(it, { do: 'board-title', title: a.title ?? '' })
      if (a.do === 'restore') { const { archived: _gone, ...rest } = it; return save(rest) }
      if (a.do === 'archive') { save({ ...it, archived: true }); return leave(a.id) }
      // A board an agent draws on would only come back.
      if (it.live) return command({ do: 'toast', text: strings() === 'pt' ? 'Este quadro está em uso; arquive-o' : 'This board is in use. Put it away instead' })
      void dropBoard(a.id, isTest ? async f => rmSync(f, { recursive: true }) : f => shell.trashItem(f)).then(() => leave(a.id), () => command({ do: 'toast', text: strings() === 'pt' ? 'Não foi possível excluir' : 'It could not be deleted' }))
      return
    }
    case 'look': {
      if (a.do === 'drop') { dropLook(a.name); return push() }
      if (a.do === 'save') { if (b) { keepLook(a.name, b.look); command({ do: 'toast', text: say('Look saved', 'Aparência guardada') }) } return push() }
      const look = findLook(a.name)
      if (!b || b.isExample || !look) return
      remember()
      // The ground is a drawing of this plan, so it stays under it.
      const next: Board = { ...b, look: { ...look, ...(b.look.ground ? { ground: b.look.ground } : {}) }, feedback: tellEdit(b.feedback, 'look', `The user gave the board their saved look "${look.name}". Keep it unless they ask for another.`) }
      save(next); paint(next)
      return command({ do: 'toast', text: say('New look', 'Aparência nova'), undo: true })
    }
    case 'setting': settings = { ...settings, ...a.set }; writeJson(SETTINGS, settings); return push()
    case 'export': if (b?.nodes.length) void saveAs(b, a.as, a.journey).catch(err => command({ do: 'toast', text: `${say('It could not be saved', 'Não foi possível salvar')}: ${String(err instanceof Error ? err.message : err).slice(0, 120)}` })); return
    case 'reveal': {
      if (a.node === undefined) { if (lastSaved && existsSync(lastSaved) && !isTest) shell.showItemInFolder(lastSaved); return }
      const r = b?.nodes.find(n => n.id === a.node)?.results?.find(x => x.id === a.result)
      if (r?.kind !== 'file') return
      if (!existsSync(r.path)) return command({ do: 'toast', text: say('The file is no longer there', 'O arquivo não está mais lá') })
      if (!isTest) shell.showItemInFolder(r.path)
      return
    }
    case 'open-board': if (getBoard(a.id)) show(a.id); return
    case 'hold': stage = { ...stage, hold: a.on }; return push()
    case 'mini': return mini(a.on)
    case 'fullscreen': theWindow()?.setFullScreen(a.on); return
    case 'undo': return undoOne()
    case 'reset-look': return resetLook()
    case 'language': settings = { ...settings, language: a.to }; writeJson(SETTINGS, settings); return push()
    case 'send-queued': if (b) save(deliver(b, b.feedback.filter(isWord), true)); return
    case 'feedback': {
      if (!b || b.isExample) return
      const f: Feedback = { id: newId('f'), kind: a.kind, text: a.text.slice(0, 4000), state: 'queued', at: Date.now(), ...((a.ask ?? a.on) ? { on: a.ask ?? a.on! } : {}) }
      let next: Board = { ...b, feedback: [...b.feedback, f].slice(-200), updatedAt: f.at }
      if (a.ask) next.asks = b.asks.map(q => (q.id === a.ask ? { ...q, answer: f.text } : q))
      if (a.kind === 'explain') next.nodes = b.nodes.map(n => (n.id === a.on ? { ...n, sceneWanted: true } : n))
      if (isUrgent(f)) next = deliver(next, [f], true)
      return save(next)
    }
  }
}

// --- what the agent does --------------------------------------------------------------------------------------------

const words = (issues: Issue[]): string => {
  const fix = issues.filter(i => i.level === 'fix'), hint = issues.filter(i => i.level === 'hint')
  return [fix.length ? `To fix:\n${fix.map(i => `- ${i.where}: ${i.text}`).join('\n')}` : '', hint.length ? `Worth knowing:\n${hint.map(i => `- ${i.where}: ${i.text}`).join('\n')}` : ''].filter(Boolean).join('\n')
}

const reminded = new Map<string, number>()
/** What the agent should know without being asked: what the person changed by hand, and where the board may be wrong. Each is said once. */
function reminder(id: string): string {
  const b = getBoard(id), now = Date.now()
  if (!b || b.isExample) return ''
  const edits = b.feedback.filter(f => f.kind === 'edit' && f.state === 'queued')
  if (edits.length) putBoard({ ...b, feedback: b.feedback.map(f => (edits.includes(f) ? { ...f, state: 'done' as const } : f)) })
  const doubts = doubtsOf(b, now).filter(d => now - (reminded.get(`${id} ${d.node} ${d.why}`) ?? 0) > QUIET)
  for (const d of doubts) reminded.set(`${id} ${d.node} ${d.why}`, now)
  return [edits.length ? `On the Diorama board:\n${edits.map(f => `- ${f.text}`).join('\n')}` : '', wordsForDoubts(b, doubts, now)].filter(Boolean).join('\n\n')
}

/** What the user said while the agent worked reaches it here, with the answer to its own report. */
function pickUp(id: string): string {
  const b = getBoard(id)
  const waiting = b?.feedback.filter(isWord) ?? [], more = reminder(id)
  if (!b || !waiting.length) return more && `\n\n${more}`
  const ids = new Set(waiting.map(f => f.id))
  const fresh = getBoard(id)!
  putBoard({ ...fresh, feedback: fresh.feedback.map(f => (ids.has(f.id) ? { ...f, state: 'seen' as const } : f)) })
  push()
  return `\n\nThe user wrote on the board:\n${wordsFor(b, waiting)}\nAct on it, then report each with \`update\` (\`feedback: [{ id, reply }]\`).${more && `\n\n${more}`}`
}

/** Puts what steps produced beside the board, and on it. All in one go, so that no copy is swept away before its step shows it. */
function withResults(b: Board, rows: unknown, idOf: (r: Record<string, unknown>) => string | undefined, issues: Issue[]): Board {
  let next = b
  for (const r of Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []) {
    const id = Array.isArray(r?.results) ? idOf(r) : undefined
    if (id && b.nodes.some(n => n.id === id)) next = addResults(next, id, takeResults(b.id, id, r.results as unknown[], issues))
  }
  if (next !== b) sweepResults(next)
  return next
}

interface Checked { issues: Issue[]; image?: string }
let checker: BrowserWindow | undefined
let checking: Promise<unknown> = Promise.resolve()
/** Draws a board or a scene where nobody sees it and looks for cut text, overlaps and script errors. */
function check(id: string, { shot, sharp, ...what }: Omit<DrawJob, 'snapshot'> & { shot?: boolean; /** Twice as fine, for a picture to keep. */ sharp?: boolean }): Promise<Checked> {
  const run = async (): Promise<Checked> => {
    if (!checker || checker.isDestroyed()) {
      checker = new BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: prefs({ offscreen: true, backgroundThrottling: false }) })
      guard(checker)
      await checker.loadURL(`${ORIGIN}/index.html?check=1`)
    }
    const w = checker
    const issues = await new Promise<Issue[]>(done => {
      const t = setTimeout(() => { ipcMain.removeAllListeners('checked'); done([{ level: 'hint', where: 'check', text: 'The drawing took too long to check.' }]) }, 9000)
      ipcMain.removeAllListeners('checked')
      ipcMain.once('checked', (_e, r: Issue[]) => { clearTimeout(t); done(r) })
      w.webContents.send('check', { snapshot: { ...snapshot(id), stage: { ...stage, mini: false } }, ...what })
    })
    if (sharp) {
      const d = w.webContents.debugger
      if (!d.isAttached()) d.attach('1.3')
      const { data } = (await d.sendCommand('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 900, scale: 2 } })) as { data: string }
      return { issues, image: data }
    }
    return { issues, ...(shot ? { image: (await w.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString('base64') } : {}) }
  }
  const next = checking.then(run, run)
  checking = next.catch(() => undefined)
  return next
}

// --- saving it for others: only ever at the person's own wish ---------------------------------------------------------

let lastSaved: string | undefined, saving = false
async function saveAs(b: Board, as: 'png' | 'pdf' | 'html', journey?: string): Promise<void> {
  if (saving) return
  const w = theWindow(), pages = pagesOf(b).filter(p => p.board.nodes.length), page = pages.find(p => p.id === journey) ?? pages[0]!
  const title = [b.title, ...(as === 'png' && pages.length > 1 && page.title ? [page.title] : [])].join(', ').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Diorama'
  const kind = { png: say('Picture', 'Imagem'), pdf: 'PDF', html: say('Web page', 'Página web') }[as]
  saving = true
  try {
    const picked = isTest ? { filePath: path.join(HOME, `${title}.${as}`) } : w ? await dialog.showSaveDialog(w, { defaultPath: path.join(app.getPath('documents'), `${title}.${as}`), filters: [{ name: kind, extensions: [as] }] }) : undefined
    if (!picked?.filePath) return
    if (as === 'pdf') command({ do: 'toast', text: say('Making the PDF…', 'Criando o PDF…') })
    const made = as === 'html' ? pageOf(b, snapshot(b.id), (html, of) => sceneDoc(html, of))
      : as === 'png' ? Buffer.from((await check(b.id, { journey: page.id, bare: 'titled', wait: 500, sharp: true })).image!, 'base64')
      : await pdfOf(b, pages)
    writeFileSync(picked.filePath, made)
    lastSaved = picked.filePath
    command({ do: 'toast', text: say('Saved', 'Salvo'), show: true })
  } finally { saving = false }
}
async function pdfOf(b: Board, pages: Page[]): Promise<Buffer> {
  const sheets: Sheet[] = [], many = pages.length > 1
  const shot = async (journey: string, stop: number, wait = 260) => `data:image/png;base64,${(await check(b.id, { journey, view: 'presentation', stop, bare: 'plain', wait, sharp: true })).image!}`
  for (const [i, p] of pages.entries()) {
    sheets.push({ image: await shot(p.id, -1), title: many && i > 0 ? p.title ?? `${say('Journey', 'Jornada')} ${i + 1}` : b.title, say: i === 0 ? [many ? p.title : '', b.goal].filter(Boolean).join('. ') || undefined : undefined, notes: [] })
    for (const [k, s] of storyOf(p.board, many).entries()) sheets.push({ image: await shot(p.id, k, b.scenes[s.scene ?? '']?.kind === 'handmade' ? 1500 : undefined), title: s.title, say: s.say, notes: notesAt(p.board, s).map(n => ({ kind: n.kind, text: n.text })) })
  }
  return printSheets(b, strings(), sheets, send => new Promise((done, fail) => {
    const t = setTimeout(() => { ipcMain.removeAllListeners('printed'); fail(new Error('the pages took too long')) }, 20_000)
    ipcMain.once('printed', () => { clearTimeout(t); done() })
    send()
  }))
}

/** Each journey is a page of its own, so each is drawn and looked at by itself. The picture is of the first. */
async function checkPages(id: string, pages: Page[], shot = false): Promise<Checked> {
  const all: Checked[] = []
  for (const p of pages) all.push(await check(id, { journey: p.id, shot: shot && !all.length }))
  const seen = new Set<string>()
  return { issues: all.flatMap(r => r.issues).filter(i => { const k = `${i.where}|${i.text}`; return !seen.has(k) && !!seen.add(k) }), ...(all[0]?.image ? { image: all[0].image } : {}) }
}
/** What a page draws, to tell whether a change touched it. */
const drawnOn = (p: Page): string => JSON.stringify([p.board.look.ground, p.board.nodes.map(n => [n.id, n.title, n.type, n.track, n.picture, n.at]), p.board.edges, p.board.loops?.map(l => [l.id, l.steps, l.until, l.times, l.every, l.word, l.at, l.art])])

async function control(id: string, input: Record<string, unknown>): Promise<Reply> {
  const asked = input.asked === true
  if (!asked && stage.hold) return { text: 'Nothing changed: the user pressed "Hold still". Change the window only when they ask for it, with `asked: true`.' }
  const moves = ['size', 'place', 'screen', 'fullscreen', 'onTop', 'opacity', 'mini', 'view', 'go', 'stop', 'play'].filter(k => input[k] !== undefined)
  if (!asked && moves.length && isInUse()) return { text: `Nothing changed: the user is using the window right now, so ${moves.join(', ')} waits. Try again at your next report.` }
  const go = (typeof input.go === 'object' && input.go ? input.go : {}) as Record<string, unknown>, pages = pagesOf(getBoard(id)!)
  if (go.journey !== undefined && !pages.some(p => p.id === go.journey)) return { text: `Nothing changed: there is no journey "${String(go.journey)}". There are: ${pages.map(p => p.id).join(', ')}.`, isError: true }
  if (current !== id) show(id)
  remember()
  const did: string[] = []
  if (input.reset === true) { stage = { ...emptyStage(), hold: stage.hold }; did.push('interface back to normal') }
  if (typeof input.css === 'string') { stage = { ...stage, css: input.css.slice(0, 100_000) }; did.push('styles') }
  if (Array.isArray(input.panels)) {
    stage = { ...stage, panels: (input.panels as Record<string, unknown>[]).slice(0, 4).flatMap((p, i) => (typeof p?.html === 'string' ? [{ id: `panel-${i + 1}`, title: String(p.title ?? 'Panel').slice(0, 60), html: p.html.slice(0, 200_000), side: (['left', 'right', 'bottom'] as const).find(s => s === p.side) ?? 'right', ...(typeof p.size === 'number' ? { size: Math.min(900, Math.max(160, p.size)) } : {}) }] : [])) }
    did.push(`${stage.panels.length} panel(s)`)
  }
  if (Array.isArray(input.hide)) { stage = { ...stage, hidden: (['progress', 'minimap', 'legend'] as const).filter(k => (input.hide as unknown[]).includes(k)) }; did.push('hidden parts') }
  if (typeof input.mini === 'boolean') { mini(input.mini); did.push(input.mini ? 'mini window' : 'full window') }
  did.push(...shapeWindow(input))
  push()
  await new Promise(r => setTimeout(r, 60))
  if (typeof input.view === 'string') { command({ do: 'view', view: input.view as ViewId }); did.push(`view ${input.view}`) }
  if (typeof input.go === 'object' && input.go) { command({ do: 'go', ...go }); did.push(go.loop ? `loop ${String(go.loop)}` : go.journey ? `journey ${String(go.journey)}` : 'camera') }
  if (typeof input.stop === 'string') { command({ do: 'stop', stop: input.stop }); did.push(`stop ${input.stop}`) }
  if (typeof input.play === 'boolean') { command({ do: 'play', on: input.play }); did.push(input.play ? 'playing' : 'paused') }
  if (Array.isArray(input.highlight)) { command({ do: 'highlight', nodes: input.highlight.map(String) }); did.push('highlight') }
  const big = ['css', 'panels', 'hide', 'size', 'place', 'fullscreen', 'mini', 'opacity'].some(k => input[k] !== undefined)
  if (big || typeof input.say === 'string') command({ do: 'toast', text: typeof input.say === 'string' ? input.say.slice(0, 140) : strings() === 'pt' ? 'O Claude mudou a janela' : 'Claude changed the window', undo: big })
  return { text: did.length ? `Done: ${did.join('; ')}.` : 'Nothing to change was given.' }
}

/** A session's board, also after the app or the session was closed in between. */
function boardFor(session: string): Board | undefined {
  const id = bySession.get(session) ?? (session ? shelf().find(s => getBoard(s.id)?.session === session)?.id : undefined)
  if (id) bySession.set(session, id)
  return getBoard(id)
}
function boardOf(session: string, title?: string): Board {
  const known = boardFor(session)
  // Work goes on, so it is on the shelf again.
  if (known?.archived) { const { archived: _gone, ...rest } = known; putBoard(rest); return rest }
  if (known) return known
  const b = { ...newBoard(title || 'New board', Date.now()), session }
  bySession.set(session, b.id)
  putBoard(b)
  return b
}

const handlers = {
  async open(body: Record<string, unknown>): Promise<Reply> {
    const session = String(body.session ?? '')
    const task = typeof body.title === 'string' ? body.title.slice(0, 90) : ''
    const old = body.fresh === true ? boardFor(session) : undefined
    if (old) { const { session: _gone, ...rest } = old; putBoard({ ...rest, live: false, busy: false }); bySession.delete(session) }
    if (session) show(boardOf(session, task).id)
    open(true)
    return { text: 'open', looks: savedLooks().map(l => l.name) }
  },
  async call(body: Record<string, unknown>): Promise<Reply> {
    const session = String(body.session ?? ''), tool = String(body.tool ?? '')
    const input = (typeof body.input === 'object' && body.input ? body.input : {}) as Record<string, unknown>
    const agent = typeof body.agent === 'string' ? body.agent : undefined
    const b = boardOf(session, typeof input.title === 'string' ? input.title : undefined)
    const by = agent ? b.agents.find(a => a.id === agent)?.name : 'Claude'
    const now = Date.now()
    if (agent && ['board', 'ask', 'window'].includes(tool)) return { text: 'Only the main agent changes the plan, asks the user or moves the window. Report your own part with `update`, or add a drawing with `scene`.', isError: true }
    let reply: Reply
    switch (tool) {
      case 'board': {
        const wanted = (typeof input.look === 'object' && input.look ? input.look : {}) as Record<string, unknown>, base = typeof wanted.use === 'string' ? findLook(wanted.use) : undefined
        const r = applyBoard(b, base ? { ...input, look: { ...base, ...wanted } } : input, now)
        if (wanted.use !== undefined && !base) r.issues.push({ level: 'fix', where: 'look.use', text: savedLooks().length ? `There is no saved look "${String(wanted.use).slice(0, 40)}". There are: ${savedLooks().map(l => `"${l.name}"`).join(', ')}.` : 'The user has saved no looks. Make one for this task.' })
        r.board = withResults(r.board, input.nodes, x => slug(x.id) ?? slug(x.title), r.issues)
        const lookChanged = r.board.look !== b.look
        if (lookChanged && b.look !== DEFAULT_LOOK) remember()
        save(r.board)
        if (!theWindow()) open(false)
        if (current !== b.id) show(b.id)
        if (lookChanged) paint(r.board)
        const pages = pagesOf(r.board).filter(p => p.board.nodes.length), was = new Set(pagesOf(b).map(drawnOn))
        const drawn = await checkPages(b.id, pages.length > 1 && !lookChanged ? pages.filter(p => !was.has(drawnOn(p))) : pages)
        reply = { text: [`The board has ${pages.length > 1 ? `${pages.length} journeys, ` : ''}${r.board.nodes.length} nodes, ${r.board.story.length} stops and ${Object.keys(r.board.scenes).length} scenes.`, words([...r.issues, ...drawn.issues]) || 'Checks passed.', ...(r.board.nodes.length > 3 && !Object.keys(r.board.scenes).length ? ['Next: about three scenes, for the steps the user is least likely to picture alone. Draw them before you ask for approval.'] : [])].join('\n') }
        break
      }
      case 'update': {
        const r = applyUpdate(b, Array.isArray(input.updates) ? (input.updates as Record<string, unknown>[]) : [], by, now, Array.isArray(input.rounds) ? (input.rounds as Record<string, unknown>[]) : [])
        r.board = withResults(r.board, input.updates, x => slug(x.node), r.issues)
        const replies = new Map((Array.isArray(input.feedback) ? (input.feedback as Record<string, unknown>[]) : []).map(f => [String(f.id), typeof f.reply === 'string' ? f.reply.slice(0, 400) : '']))
        const next = { ...r.board, feedback: r.board.feedback.map(f => (replies.has(f.id) ? { ...f, state: 'done' as const, ...(replies.get(f.id) ? { reply: replies.get(f.id)! } : {}) } : f)) }
        save(next)
        for (const n of next.nodes) if (n.type === 'milestone' && n.state === 'done' && b.nodes.find(o => o.id === n.id)?.state !== 'done') notify(n.title, b.title)
        reply = { text: words(r.issues) || 'Noted.' }
        break
      }
      case 'scene': {
        const r = applyScene(b, input, now)
        if (!r.scene) { reply = { text: `The scene was not added.\n${words(r.issues)}`, isError: true }; break }
        save(r.board)
        const drawn = await check(b.id, { scene: r.scene.id })
        reply = { text: `Scene "${r.scene.id}" is on the board.\n${words([...r.issues, ...drawn.issues]) || 'Checks passed.'}` }
        break
      }
      case 'ask': {
        const text = typeof input.question === 'string' ? input.question.trim().slice(0, 600) : ''
        if (!text) { reply = { text: 'Say what to ask in `question`.', isError: true }; break }
        const kind = input.kind === 'approval' ? 'approval' : 'question'
        const options = Array.isArray(input.options) ? input.options.map(o => String(o).slice(0, 80)).slice(0, 4) : []
        const ask: Ask = { id: newId('ask'), kind, text, options, at: now, ...(typeof input.node === 'string' ? { node: input.node } : {}) }
        save({ ...b, asks: [...b.asks, ask].slice(-40), nodes: b.nodes.map(n => (n.id === ask.node && n.state !== 'done' ? { ...n, state: 'waiting' as const } : n)) })
        notify(kind === 'approval' ? (strings() === 'pt' ? 'O plano espera por ti' : 'The plan is ready for you') : text, b.title)
        reply = { text: 'Shown to the user. Their answer arrives as a message from them. End your turn now, unless you have other work that does not depend on it.' }
        break
      }
      case 'window': reply = await control(b.id, input); break
      case 'look': {
        // With nothing named, the picture is the window itself: what the user sees now.
        const inside = typeof input.scene === 'string' || typeof input.view === 'string', pages = pagesOf(b).filter(p => (typeof input.journey === 'string' ? p.id === input.journey : p.board.nodes.length))
        if (!pages.length && typeof input.journey === 'string') { reply = { text: `There is no journey "${input.journey}". There are: ${pagesOf(b).map(p => p.id).join(', ')}.`, isError: true }; break }
        const own = input.picture === true && typeof input.journey !== 'string' && typeof input.scene !== 'string' && typeof input.view !== 'string' && current === b.id ? theWindow() : undefined
        const r = !inside && pages.length ? await checkPages(b.id, pages, input.picture === true && !own) : await check(b.id, { ...(typeof input.journey === 'string' ? { journey: input.journey } : {}), ...(typeof input.scene === 'string' ? { scene: input.scene } : {}), ...(typeof input.view === 'string' ? { view: input.view as ViewId } : {}), shot: input.picture === true && !own })
        if (own) r.image = (await own.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString('base64')
        reply = { text: words(r.issues) || 'Checks passed.', ...(r.image ? { image: r.image } : {}) }
        break
      }
      default: reply = { text: `No such tool: ${tool}`, isError: true }
    }
    return agent ? reply : { ...reply, text: reply.text + pickUp(b.id) }
  },
  events(body: Record<string, unknown>): string {
    const session = String(body.session ?? '')
    let b = boardFor(session)
    if (!b) return ''
    const now = Date.now()
    for (const e of (Array.isArray(body.events) ? body.events : []) as SessionEvent[]) {
      b = applyEvent(b, e, now)
      // A turn that starts has read what was sent to it.
      if (e.kind === 'busy' && e.on) b = { ...b, feedback: b.feedback.map(f => (f.state === 'sent' ? { ...f, state: 'seen' as const } : f)) }
      // The turn ended with words still waiting: the natural pause they were waiting for.
      if (e.kind === 'busy' && !e.on) b = deliver(b, b.feedback.filter(isWord), false)
    }
    save(b)
    return reminder(b.id)
  },
  knows: (session: string) => { const b = boardFor(session); return { board: !!b, deep: !!b && isTilted(b) } },
  listening(session: string): void {
    const b = boardFor(session)
    if (b && !b.live) save({ ...b, live: true })
  },
}

// --- start ----------------------------------------------------------------------------------------------------------

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' }
const APP_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src diorama:; connect-src 'none'; base-uri 'none'; form-action 'none'"
const SCENE_CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"
/** Tells the window about errors, and gives the agent's drawing the board's colours and the current step. */
const SCENE_HEAD = `<meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;color:var(--ink);font-family:var(--body,system-ui,sans-serif)}h1,h2,h3{font-family:var(--display,inherit)}</style><script>addEventListener('error',e=>parent.postMessage({diorama:'error',text:String(e.message)},'*'));addEventListener('unhandledrejection',e=>parent.postMessage({diorama:'error',text:String(e.reason)},'*'));addEventListener('message',e=>{const d=e.data||{};if(d.diorama==='look')for(const k in d.vars)document.documentElement.style.setProperty(k,d.vars[k]);if(d.diorama==='step')dispatchEvent(new CustomEvent('step',{detail:d.step}))});addEventListener('load',()=>parent.postMessage({diorama:'ready'},'*'))</script>`

const FONT_FILES: Record<FontKey, string> = { overpass: 'overpass', hanken: 'hanken-grotesk', bricolage: 'bricolage-grotesque', newsreader: 'newsreader', alegreya: 'alegreya-sans', youngserif: 'young-serif', fell: 'im-fell-english', gaegu: 'gaegu', fredoka: 'fredoka' }
/** A sealed drawing may fetch nothing, so the board's own fonts travel inside its page. */
const fontCss = new Map<FontKey, string>()
function fontsFor(look: Look): string {
  return [...new Set([look.type.display, look.type.body])].map(key => {
    const known = fontCss.get(key); if (known !== undefined) return known
    const dir = path.join(__dirname, 'renderer', 'assets'), name = FONT_FILES[key]
    const css = !name || !existsSync(dir) ? '' : readdirSync(dir).filter(f => f.startsWith(`${name}-latin-`) && /-latin-(wght|\d+)-normal-[^.]+\.woff2$/.test(f)).map(f =>
      `@font-face{font-family:${FONTS[key]};font-weight:${/-latin-(\d+)-/.exec(f)?.[1] ?? '100 900'};src:url(data:font/woff2;base64,${readFileSync(path.join(dir, f)).toString('base64')}) format('woff2')}`).join('')
    fontCss.set(key, css)
    return css
  }).join('')
}

/** A sealed drawing as the page its frame loads. */
const sceneDoc = (html: string, of: Board | undefined): string => `<!doctype html>${SCENE_HEAD}<style>${of ? fontsFor(of.look) : ''}</style>${html}`

function serve(): void {
  const root = path.join(__dirname, 'renderer')
  protocol.handle('diorama', async req => {
    const url = new URL(req.url)
    if (url.host === 'scene') {
      const [, board, kind, id] = url.pathname.split('/').map(decodeURIComponent)
      const of = getBoard(board), scene = kind === 's' ? of?.scenes[id ?? ''] : undefined
      const html = scene?.kind === 'handmade' ? scene.html : kind === 'p' ? stage.panels.find(p => p.id === id)?.html : undefined
      return html === undefined ? new Response('', { status: 404 }) : new Response(sceneDoc(html, of), { headers: { 'content-type': 'text/html', 'content-security-policy': SCENE_CSP } })
    }
    const result = resultFile(url.pathname), file = result ?? path.normalize(path.join(root, url.pathname))
    if (url.host !== 'app' || (!result && !file.startsWith(root + path.sep)) || !existsSync(file)) return new Response('', { status: 404 })
    const res = await net.fetch(pathToFileURL(file).toString())
    return new Response(res.body, { headers: { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': APP_CSP } })
  })
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => open(true))
  void app.whenReady().then(async () => {
    register()
    sealSession()
    serve()
    loadBoards(path.join(__dirname, 'examples'))
    ipcMain.handle('snapshot', () => snapshot())
    ipcMain.on('act', (e, a: UserAction) => { if (e.sender === theWindow()?.webContents) act(a) })
    const stop = await startServer(handlers)
    app.on('will-quit', () => { flushBoards(); stop() })
    const first = process.env.DIORAMA_BOARD ?? shelf().find(s => !s.archived)?.id
    if (first) current = first
    if (!process.argv.includes('--quiet')) open(true)
  })
  app.on('window-all-closed', () => app.quit())
  // The hidden checker must not keep the app alive once the person closed the window.
  app.on('browser-window-created', (_e, w) => w.on('closed', () => { if (!theWindow() && checker && !checker.isDestroyed() && w !== checker) checker.destroy() }))
}
