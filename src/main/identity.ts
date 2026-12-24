import { Notification, app, shell } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { HOME } from './store'

/** Tests leave no trace outside their own folder. */
export const isTest = process.env.DIORAMA_HIDDEN === '1' || !!process.env.DIORAMA_HOME
/** Run from its source, it is another app to Windows, so it never takes over the installed one's place. */
const isInstalled = path.resolve(process.execPath).toLowerCase().startsWith(path.join(HOME, 'runtime').toLowerCase() + path.sep)
const NAME = isInstalled ? 'Diorama' : 'Diorama (source)'
const APP_ID = isInstalled ? 'dev.diorama.window' : 'dev.diorama.source'
const TOAST = isInstalled ? '{6F1B9C52-3D0E-4C7A-9B58-0A7E4D21C8F3}' : '{6F1B9C52-3D0E-4C7A-9B58-0A7E4D21C8F4}'

export const PICTURE = path.join(__dirname, 'diorama.png')
/** Kept beside the boards: the plugin's own folder is another one after each update. */
const ICO = path.join(HOME, 'diorama.ico'), START = path.join(HOME, 'start.cjs')
export const ICON = process.platform === 'win32' ? path.join(__dirname, 'diorama.ico') : PICTURE

/** Who this is to the system: its name, and the icon in the taskbar, the dock, the Start menu and on notifications. Before `ready`. */
export function introduce(): void {
  app.setName(NAME)
  if (process.platform !== 'win32') return
  app.setAppUserModelId(APP_ID)
  app.setToastActivatorCLSID(TOAST)
}

/**
 * The first use of notifications makes Electron write a Start menu entry for this app, named "Electron" and with its own icon,
 * over the one another Electron app may have left there. Two entries with one identity, and Windows may show either: so that
 * file goes back to what it was, or away when it was only ever Diorama's.
 */
function wakeNotifications(programs: string): void {
  const theirs = path.join(programs, `${path.parse(process.execPath).name.replace(/^./, c => c.toUpperCase())}.lnk`)
  const isOurs = (): boolean => { try { return /^dev\.diorama/.test(shell.readShortcutLink(theirs).appUserModelId ?? '') } catch { return false } }
  const before = existsSync(theirs) && !isOurs() ? readFileSync(theirs) : undefined
  if (!before) rmSync(theirs, { force: true })
  Notification.isSupported()
  // Electron writes it in the background, a moment later.
  let tries = 0
  const timer = setInterval(() => {
    if (!isOurs()) { if (++tries > 100) clearInterval(timer); return }
    clearInterval(timer)
    try { if (before) writeFileSync(theirs, before); else rmSync(theirs, { force: true }) } catch { /* it stays as Electron left it */ }
  }, 100)
  timer.unref()
}

/**
 * Windows takes a notification's name and icon from a Start menu entry. This makes it, and it opens Diorama
 * too.
 */
export function register(): void {
  if (process.platform === 'darwin') return app.dock?.setIcon(PICTURE)
  if (process.platform !== 'win32' || isTest) return
  try {
    mkdirSync(HOME, { recursive: true })
    copyFileSync(path.join(__dirname, 'diorama.ico'), ICO)
    writeFileSync(START, `// Written by Diorama at each start: opens the version used last.\nrequire(${JSON.stringify(path.join(__dirname, 'main.cjs'))})\n`)
    const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', `${NAME}.lnk`)
    wakeNotifications(path.dirname(link))
    shell.writeShortcutLink(link, existsSync(link) ? 'replace' : 'create', {
      target: process.execPath, args: `"${START}"`, cwd: HOME, description: 'The picture of what Claude is doing', icon: ICO, iconIndex: 0, appUserModelId: APP_ID, toastActivatorClsid: TOAST,
    })
  } catch { /* the window works without it */ }
}
/** So that a Diorama pinned to the taskbar keeps its name and icon, and opens again. */
export function describe(w: Electron.BrowserWindow): void {
  if (process.platform !== 'win32') return
  w.setAppDetails({ appId: APP_ID, ...(isTest ? {} : { appIconPath: ICO, appIconIndex: 0, relaunchCommand: `"${process.execPath}" "${START}"`, relaunchDisplayName: NAME }) })
}
