import { _electron } from 'playwright-core'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import electron from 'electron'
/** Starts the built app with a home of its own, out of sight unless SHOW=1, so a test never touches the user's boards.
 * A window that is truly hidden is only drawn twice a second, so this one is shown, but beyond every screen. */
export async function start({ size = [1440, 900], env = {} } = {}) {
  const home = env.DIORAMA_HOME ?? mkdtempSync(path.join(tmpdir(), 'diorama-'))
  const app = await _electron.launch({ executablePath: electron, args: ['--disable-features=CalculateNativeWinOcclusion', '.'], env: { ...process.env, DIORAMA_HOME: home, DIORAMA_HIDDEN: process.env.SHOW ? '' : '1', ...env } })
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.setDefaultTimeout(5000)
  await page.waitForSelector('.app')
  await app.evaluate(({ BrowserWindow }, [width, height, show]) => { const w = BrowserWindow.getAllWindows()[0]; if (!show) { w.setSkipTaskbar(true); w.setFocusable(false) } w.setBounds({ x: show ? 40 : -6000, y: 0, width, height }); w.showInactive() }, [...size, !!process.env.SHOW])
  await page.waitForTimeout(150)
  await page.evaluate(() => document.fonts.ready)
  mkdirSync('e2e/out', { recursive: true })
  return { app, page, errors, home, shot: n => page.screenshot({ path: `e2e/out/${n}.png` }), wait: ms => page.waitForTimeout(ms) }
}
