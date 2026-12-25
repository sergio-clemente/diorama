/** Saves example boards the way a person does, to look at the results: `node e2e/saved.mjs <board id>…` → e2e/out/<id>.{png,pdf,html}. */
import { copyFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { start } from './drive.mjs'
await Promise.all(process.argv.slice(2).map(async id => {
  const s = await start({ env: { DIORAMA_BOARD: id, ...(process.env.FROM ? { DIORAMA_HOME: process.env.FROM } : {}) } })
  for (const [label, ext] of [['Picture', 'png'], ['Presentation, as', 'pdf'], ['Web page', 'html']]) {
    const t = Date.now()
    await s.page.click('[aria-label="This board"]'); await s.page.click(`.menuitem:has-text("${label}")`)
    await s.page.waitForSelector('.toast .textbutton', { timeout: 45_000 }); await s.page.click('.toast .textbutton')
    const f = readdirSync(s.home).find(x => x.endsWith(`.${ext}`)), from = path.join(s.home, f); copyFileSync(from, `e2e/out/${id}.${ext}`)
    console.log(`${id}.${ext}: ${Math.round(statSync(from).size / 1024)} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`)
  }
  if (s.errors.length) console.log(id, s.errors)
  await s.app.close()
}))
