/** Draws the icon files from src/icon/*.svg: `node tools/icon.mjs`. Run it after changing a drawing; the results are committed. */
import { _electron } from 'playwright-core'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import electron from 'electron'
const dir = mkdtempSync(path.join(tmpdir(), 'icon-'))
writeFileSync(path.join(dir, 'main.cjs'), "const{app,BrowserWindow}=require('electron');app.setPath('userData',__dirname+'/data');app.whenReady().then(()=>new BrowserWindow({show:false}).loadURL('about:blank'))")
const app = await _electron.launch({ executablePath: electron, args: [path.join(dir, 'main.cjs')] })
const page = await app.firstWindow()
const png = async (file, size) => Buffer.from(await page.evaluate(async ([svg, n]) => {
  const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', `<svg width="${n}" height="${n}" `))}`; await img.decode()
  const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(img, 0, 0, n, n)
  return c.toDataURL('image/png').split(',')[1]
}, [readFileSync(`src/icon/${file}.svg`, 'utf8'), size]), 'base64')
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256], images = []
for (const n of sizes) images.push(await png(n <= 32 ? 'icon-small' : 'icon', n))
writeFileSync('src/icon/diorama.png', await png('icon', 512))
writeFileSync('plugin/.claude-plugin/icon.png', await png('icon', 1024))
await app.close()
// An .ico is a list of pictures: 6 bytes of header, 16 for each, then the PNG files.
const head = Buffer.alloc(6 + 16 * sizes.length)
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4)
let at = head.length
sizes.forEach((n, i) => { const e = 6 + 16 * i; head[e] = head[e + 1] = n % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(images[i].length, e + 8); head.writeUInt32LE(at, e + 12); at += images[i].length })
writeFileSync('src/icon/diorama.ico', Buffer.concat([head, ...images]))
if (process.argv[2]) images.forEach((b, i) => writeFileSync(path.join(process.argv[2], `icon-${sizes[i]}.png`), b))
