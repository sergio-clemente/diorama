import { BrowserWindow, Notification, app, screen, session } from 'electron'
import path from 'node:path'
import { mix } from '../shared/color'
import type { Board, Stage } from '../shared/types'
import { ICON, PICTURE, describe, isTest } from './identity'
import { HOME, readJson, writeJson } from './store'

export const ORIGIN = 'diorama://app'
const BOUNDS = path.join(HOME, 'window.json')
const BAR = 44
export const emptyStage = (): Stage => ({ css: '', panels: [], hidden: [], hold: false, mini: false })

let win: BrowserWindow | null = null
let before: Electron.Rectangle | undefined
let lastActive = 0
export const theWindow = (): BrowserWindow | null => (win && !win.isDestroyed() ? win : null)
export const noteActive = (): void => { lastActive = Date.now() }
/** The person is using the window: focused, and touched in the last few seconds. */
export const isInUse = (): boolean => !!theWindow()?.isFocused() && Date.now() - lastActive < 5000

/** Nothing the window shows may reach the network or the disk. */
export function sealSession(): void {
  const s = session.defaultSession
  // The app's own files are read by this process (no web contents); a page may never ask for one.
  s.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(diorama|data|blob|devtools):/.test(d.url) && !(d.url.startsWith('file:') && d.webContentsId === undefined) }))
  s.setPermissionRequestHandler((_w, _p, done) => done(false))
  s.setPermissionCheckHandler(() => false)
  s.on('will-download', e => e.preventDefault())
}
export function guard(w: BrowserWindow): void {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
  w.webContents.on('will-frame-navigate', e => { if (!e.url.startsWith('diorama://scene/')) e.preventDefault() })
  w.webContents.on('will-attach-webview', e => e.preventDefault())
}
export const prefs = (extra: Electron.WebPreferences = {}): Electron.WebPreferences => ({
  preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, spellcheck: false, ...extra,
})

export function openWindow(onKey: (what: 'reset' | 'mini' | 'fullscreen') => void, onReady: () => void): BrowserWindow {
  const now = theWindow()
  if (now) return now
  const area = screen.getPrimaryDisplay().workArea
  const saved = readJson<Electron.Rectangle>(BOUNDS)
  const seen = saved && screen.getAllDisplays().some(d => saved.x < d.workArea.x + d.workArea.width - 80 && saved.x + saved.width > d.workArea.x + 80 && saved.y >= d.workArea.y - 10 && saved.y < d.workArea.y + d.workArea.height - 80)
  const width = Math.min(1440, Math.round(area.width * 0.86)), height = Math.min(920, Math.round(area.height * 0.88))
  win = new BrowserWindow({
    ...(seen ? saved : { width, height }), minWidth: 360, minHeight: 240, show: false, title: 'Diorama', icon: ICON, backgroundColor: '#26315F',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#FFFFFF', height: BAR }, webPreferences: prefs({ autoplayPolicy: 'no-user-gesture-required', ...(process.env.DIORAMA_HIDDEN === '1' ? { backgroundThrottling: false } : {}) }),
  })
  win.setMenu(null)
  describe(win)
  guard(win)
  // These work whatever the agent has done to the interface.
  win.webContents.on('before-input-event', (e, input) => {
    noteActive()
    if (input.type !== 'keyDown') return
    const mod = input.control || input.meta
    if (mod && input.shift && input.code === 'KeyR') { e.preventDefault(); onKey('reset') }
    else if (mod && input.shift && input.code === 'KeyM') { e.preventDefault(); onKey('mini') }
    else if (input.key === 'F11') { e.preventDefault(); onKey('fullscreen') }
    else if (mod && input.shift && input.code === 'KeyI' && !app.isPackaged) win?.webContents.toggleDevTools()
  })
  let saving: NodeJS.Timeout | undefined
  const save = () => { clearTimeout(saving); saving = setTimeout(() => { if (theWindow() && !before && !win!.isFullScreen() && !win!.isMaximized() && !win!.isMinimized()) writeJson(BOUNDS, win!.getBounds()) }, 500) }
  win.on('resize', save); win.on('move', save)
  win.on('closed', () => { win = null })
  win.once('ready-to-show', onReady)
  void win.loadURL(`${ORIGIN}/index.html`)
  return win
}

/** The title bar's buttons take the board's colours. */
export function paint(board: Board | null): void {
  const w = theWindow()
  if (!w || !board) return
  const sky = board.look.backdrop.find(l => l.kind === 'sky')
  const top = sky?.kind === 'sky' ? sky.colors[0]! : board.look.palette.surface
  w.setBackgroundColor(top)
  if (process.platform !== 'darwin') w.setTitleBarOverlay({ color: mix(top, top, 0), symbolColor: board.look.palette.onSky, height: BAR })
  w.setTitle(`${board.title} - Diorama`)
}

export function setMini(on: boolean): void {
  const w = theWindow()
  if (!w) return
  if (on && !before) {
    if (w.isFullScreen()) w.setFullScreen(false)
    before = w.getBounds()
    const a = screen.getDisplayMatching(before).workArea
    w.setAlwaysOnTop(true, 'floating')
    w.setBounds({ width: 380, height: 260, x: a.x + a.width - 396, y: a.y + a.height - 276 })
  } else if (!on && before) {
    w.setAlwaysOnTop(false)
    w.setBounds(before)
    before = undefined
  }
}

export type WindowState = { bounds: Electron.Rectangle; opacity: number; onTop: boolean; full: boolean }
export const windowState = (): WindowState | null => { const w = theWindow(); return w ? { bounds: w.getBounds(), opacity: w.getOpacity(), onTop: w.isAlwaysOnTop(), full: w.isFullScreen() } : null }
export function restoreWindow(s: WindowState): void {
  const w = theWindow()
  if (!w) return
  w.setFullScreen(s.full); w.setOpacity(s.opacity); w.setAlwaysOnTop(s.onTop)
  if (!s.full) w.setBounds(s.bounds)
}

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : undefined)
/** Size, place, screen, full screen, on top and see-through. Always stays on a screen and visible. */
export function shapeWindow(c: Record<string, unknown>): string[] {
  const w = theWindow()
  if (!w) return []
  const did: string[] = []
  const displays = screen.getAllDisplays()
  const target = displays[(n(c.screen) ?? 0) - 1] ?? screen.getDisplayMatching(w.getBounds())
  const a = target.workArea
  if (c.fullscreen !== undefined) { w.setFullScreen(c.fullscreen === true); did.push(c.fullscreen === true ? 'full screen' : 'left full screen') }
  const size = (c.size ?? {}) as Record<string, unknown>
  if (c.size !== undefined || c.place !== undefined || c.screen !== undefined) {
    if (w.isMaximized()) w.unmaximize()
    const b = w.getBounds()
    let width = Math.min(a.width, Math.max(360, n(size.width) ?? b.width)), height = Math.min(a.height, Math.max(240, n(size.height) ?? b.height))
    let x = b.x, y = b.y
    const p = c.place
    if (p === 'left' || p === 'right') { width = n(size.width) ?? Math.round(a.width / 2); height = a.height; x = p === 'left' ? a.x : a.x + a.width - width; y = a.y }
    else if (typeof p === 'object' && p !== null) { x = a.x + (n((p as Record<string, unknown>).x) ?? 0); y = a.y + (n((p as Record<string, unknown>).y) ?? 0) }
    else if (p === 'center' || c.screen !== undefined) { x = a.x + Math.round((a.width - width) / 2); y = a.y + Math.round((a.height - height) / 2) }
    x = Math.min(Math.max(x, a.x), a.x + a.width - width); y = Math.min(Math.max(y, a.y), a.y + a.height - height)
    w.setBounds({ x, y, width, height }, true)
    did.push(`window at ${x - a.x},${y - a.y}, ${width}x${height}`)
  }
  if (typeof c.onTop === 'boolean') { w.setAlwaysOnTop(c.onTop, 'floating'); did.push(c.onTop ? 'always on top' : 'not on top') }
  if (typeof c.opacity === 'number') { const o = Math.min(1, Math.max(0.4, c.opacity)); w.setOpacity(o); did.push(`opacity ${o}`) }
  return did
}

export function notify(title: string, body: string): void {
  const w = theWindow()
  if (!w || w.isFocused() || isTest || !Notification.isSupported()) return
  const note = new Notification({ title, body, silent: true, ...(process.platform === 'darwin' ? {} : { icon: PICTURE }) })
  note.on('click', () => { w.show(); w.focus() })
  note.show()
}
