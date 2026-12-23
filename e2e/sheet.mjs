/** Puts pictures from e2e/out side by side in one: `node e2e/sheet.mjs out.png a b c d`. */
import { readFileSync } from 'node:fs'
import { _electron } from 'playwright-core'
import electron from 'electron'
const [out, ...names] = process.argv.slice(2)
const app = await _electron.launch({ executablePath: electron, args: ['--disable-features=CalculateNativeWinOcclusion', 'e2e/blank.cjs'] })
const page = await app.firstWindow()
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#888">${names.map(n => `<img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`e2e/out/${n}.png`).toString('base64')}">`).join('')}`)
await page.waitForTimeout(200)
await page.screenshot({ path: `e2e/out/${out}`, fullPage: true })
await app.close()
