/** Pictures of the window in its main moments: `node e2e/look.mjs [part]`. Without a part, all of them side by side. */
import { spawn } from 'node:child_process'
import { start } from './drive.mjs'
const present = async (p, n) => { await p.click('[role=tab]:nth-child(2)'); for (let i = 0; i < n; i++) await p.keyboard.press('ArrowRight') }
const open = async (p, id) => { await p.click(`[data-node="${id}"] .peek`) }
/** What a scene shows stays in the window. */
const inside = async (p, id) => { const out = await p.evaluate(() => [...document.querySelectorAll('.framed > *')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 }).map(e => e.className)); if (out.length) throw new Error(`${id} runs out of the window: ${out}`) }
const each = async ({ page, shot, wait }, ids) => { for (const id of ids) { await open(page, id); await wait(1200); await inside(page, id); await shot(`scene-${id}`); await page.keyboard.press('Escape'); await page.waitForSelector('.scenestage', { state: 'detached' }) } }
const parts = {
  overview: async ({ page, shot, wait }) => { await wait(500); await shot('overview'); await page.click('[data-node="provider"] .nodebutton'); await wait(900); await shot('inspector') },
  map: async ({ page, shot, wait }) => { await open(page, 'talk'); await wait(900); await shot('map'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await wait(1300); await shot('map-step') },
  inner: async ({ page, shot, wait }) => { await open(page, 'orders'); await wait(700); await page.click('.partbutton:has(.within)'); await wait(900); await shot('tree') },
  sequence: async ({ page, shot, wait }) => { await open(page, 'payments'); await wait(500); await page.keyboard.press('ArrowRight'); await wait(700); await shot('sequence') },
  sheets: s => each(s, ['stock', 'shopper']), flows: s => each(s, ['tracking', 'load', 'drills']),
  present: async ({ page, shot, wait }) => { await present(page, 1); await wait(1200); await shot('present-handmade'); await page.keyboard.press('ArrowRight'); await wait(1400); await shot('present-frame'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await wait(1400); await shot('present-ask') },
  lists: async ({ page, shot, wait }) => { await page.click('[role=tab]:nth-child(3)'); await wait(300); await shot('timeline'); await page.click('[role=tab]:nth-child(4)'); await wait(300); await shot('agents'); await page.click('.titlebar .skybutton'); await wait(500); await shot('shelf') },
  journal: async ({ page, shot, wait }) => { await wait(700); await shot('j-overview'); await page.click('[data-node="seven"] .nodebutton'); await wait(900); await shot('j-seven'); await present(page, 1); await wait(1300); await shot('j-frame') },
  isle: async ({ page, shot, wait }) => { await wait(700); await shot('i-overview'); await present(page, 2); await wait(1300); await shot('i-frame') },
  meadow: async ({ page, shot, wait }) => { await open(page, 'light'); await wait(700); await page.keyboard.press('ArrowRight'); await wait(3500); await shot('j-lamps') },
  web: async ({ page, shot, wait }) => { await open(page, 'web'); await wait(700); await page.keyboard.press('ArrowRight'); await wait(1300); await shot('j-web'); await page.keyboard.press('Escape'); await page.waitForSelector('.scenestage', { state: 'detached' }); await open(page, 'pollen'); await wait(1300); await shot('j-pollen') },
  wind: async ({ page, shot, wait }) => { await open(page, 'weather'); await wait(700); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await wait(2600); await shot('i-wind') },
  walk: async ({ page, shot, wait }) => { await open(page, 'bell'); await wait(700); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await wait(1300); await shot('i-walk') },
  papers: s => each(s, ['fair', 'counts', 'paper', 'town']),
  isleSheets: s => each(s, ['ferry', 'food', 'power', 'tickets']),
  bakery: async ({ page, shot, wait }) => { await wait(700); await shot('b-overview'); await page.click('.ringwords'); await wait(900); await shot('b-rounds'); await present(page, 1); await wait(1300); await shot('b-stop') },
  paper: async ({ page, shot, wait }) => { await wait(700); await shot('p-overview'); await page.click('[data-node="copy"] .nodebutton'); await wait(900); await shot('p-inspector'); await present(page, 1); await wait(1300); await shot('p-frame'); await page.keyboard.press('ArrowRight'); await wait(1200); await shot('p-years') },
  paperEnd: async ({ page, shot, wait }) => { await present(page, 5); await wait(1500); await shot('p-end'); await page.keyboard.press('ArrowLeft'); await wait(1300); await shot('p-lever') },
  paperNarrow: async ({ page, shot, wait }) => { await wait(400); await shot('p-narrow'); await present(page, 1); await wait(1300); await shot('p-narrow-present') },
  europe: async ({ page, shot, wait }) => { await wait(800); await shot('e-overview'); await page.click('[data-node="venice"] .nodebutton'); await wait(900); await shot('e-inspector'); await present(page, 1); await wait(1400); await shot('e-west') },
  europeEnd: async ({ page, shot, wait }) => { await present(page, 4); await wait(1500); await shot('e-night'); await page.keyboard.press('ArrowRight'); await wait(1400); await shot('e-end') },
  europeSheets: s => each(s, ['lisbon', 'berlin']),
  floors: async ({ page, shot, wait }) => { await wait(700); await page.mouse.move(700, 450); for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, 260); await wait(60) } await wait(700); await shot('p-far') },
  europeFar: async ({ page, shot, wait }) => { await wait(700); await page.mouse.move(700, 450); for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, 260); await wait(60) } await wait(700); await shot('e-far') },
  europeNarrow: async ({ page, shot, wait }) => { await wait(400); await shot('e-narrow'); await present(page, 2); await wait(1300); await shot('e-narrow-present') },
  isleNarrow: async ({ page, shot, wait }) => { await wait(400); await shot('i-narrow'); await present(page, 2); await wait(1300); await shot('i-narrow-present') },
  narrow: async ({ page, shot, wait }) => { await wait(400); await shot('narrow'); await present(page, 3); await wait(1300); await shot('narrow-present') },
}
/** Parts that look at another board than the first. */
const boards = { journal: 'example-journal', meadow: 'example-journal', web: 'example-journal', isle: 'example-island', wind: 'example-island', walk: 'example-island', papers: 'example-journal', bakery: 'example-bakery', floors: 'example-paper', europeFar: 'example-europe', europe: 'example-europe', europeEnd: 'example-europe', europeSheets: 'example-europe', europeNarrow: 'example-europe', paper: 'example-paper', paperEnd: 'example-paper', paperNarrow: 'example-paper', isleSheets: 'example-island', isleNarrow: 'example-island' }
const which = process.argv[2]
if (which) {
  const s = await start({ ...(/narrow/i.test(which) ? { size: [760, 860] } : {}), env: boards[which] ? { DIORAMA_BOARD: boards[which] } : {} })
  const t = Date.now()
  try { await parts[which](s) } catch (e) { console.error(which, String(e).split('\n').slice(0, 3).join(' ')); process.exitCode = 1 } finally { console.log(`${which}: ${((Date.now() - t) / 1000).toFixed(1)}s`); await s.app.close() }
  if (s.errors.length) { console.error(which, s.errors); process.exitCode = 1 }
} else {
  // Four windows at a time: more would only make each other wait.
  const queue = Object.keys(parts)
  await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = queue.shift());) await new Promise(done => spawn(process.execPath, ['e2e/look.mjs', k], { stdio: 'inherit' }).on('exit', code => { if (code) { process.exitCode = 1; console.error(`${k} failed`) } done() })) }))
  console.log(process.exitCode ? 'some parts failed' : 'all parts drawn, no errors in the window')
}
