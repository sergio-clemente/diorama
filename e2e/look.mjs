/** Pictures of the window in its main moments: `node e2e/look.mjs [part]`. Without a part, all of them side by side. */
import { spawn } from 'node:child_process'
import { start } from './drive.mjs'
const present = async (p, n) => { await p.click('[role=tab]:nth-child(2)'); for (let i = 0; i < n; i++) await p.keyboard.press('ArrowRight') }
const open = async (p, id) => { await p.click(`[data-node="${id}"] .peek`) }
const each = async ({ page, shot, wait }, ids) => { for (const id of ids) { await open(page, id); await wait(1200); await shot(`scene-${id}`); await page.keyboard.press('Escape'); await page.waitForSelector('.scenestage', { state: 'detached' }) } }
const parts = {
  overview: async ({ page, shot, wait }) => { await wait(500); await shot('overview'); await page.click('[data-node="provider"] .nodebutton'); await wait(900); await shot('inspector') },
  map: async ({ page, shot, wait }) => { await open(page, 'talk'); await wait(900); await shot('map'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await wait(1300); await shot('map-step') },
  inner: async ({ page, shot, wait }) => { await open(page, 'orders'); await wait(700); await page.click('.partbutton:has(.within)'); await wait(900); await shot('tree') },
  sequence: async ({ page, shot, wait }) => { await open(page, 'payments'); await wait(500); await page.keyboard.press('ArrowRight'); await wait(700); await shot('sequence') },
  sheets: s => each(s, ['stock', 'shopper']), flows: s => each(s, ['tracking', 'load', 'drills']),
  present: async ({ page, shot, wait }) => { await present(page, 1); await wait(1200); await shot('present-handmade'); await page.keyboard.press('ArrowRight'); await wait(1400); await shot('present-frame'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await wait(1400); await shot('present-ask') },
  lists: async ({ page, shot, wait }) => { await page.click('[role=tab]:nth-child(3)'); await wait(300); await shot('timeline'); await page.click('[role=tab]:nth-child(4)'); await wait(300); await shot('agents'); await page.click('.titlebar .skybutton'); await wait(500); await shot('shelf') },
  narrow: async ({ page, shot, wait }) => { await wait(400); await shot('narrow'); await present(page, 3); await wait(1300); await shot('narrow-present') },
}
const which = process.argv[2]
if (which) {
  const s = await start(which === 'narrow' ? { size: [760, 860] } : {})
  const t = Date.now()
  try { await parts[which](s) } catch (e) { console.error(which, String(e).split('\n').slice(0, 3).join(' ')); process.exitCode = 1 } finally { console.log(`${which}: ${((Date.now() - t) / 1000).toFixed(1)}s`); await s.app.close() }
  if (s.errors.length) { console.error(which, s.errors); process.exitCode = 1 }
} else {
  // Four windows at a time: more would only make each other wait.
  const queue = Object.keys(parts)
  await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = queue.shift());) await new Promise(done => spawn(process.execPath, ['e2e/look.mjs', k], { stdio: 'inherit' }).on('exit', code => { if (code) { process.exitCode = 1; console.error(`${k} failed`) } done() })) }))
  console.log(process.exitCode ? 'some parts failed' : 'all parts drawn, no errors in the window')
}
