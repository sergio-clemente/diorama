import { BrowserWindow } from 'electron'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { covers, forSharing } from '../shared/share'
import { FONTS, type Board, type Snapshot } from '../shared/types'
import { resultFile } from './results'
import { ORIGIN, guard, prefs } from './window'

const RENDERER = path.join(__dirname, 'renderer')
const data = (file: string, type: string): string => `data:${type};base64,${readFileSync(file).toString('base64')}`
/** Nothing but what is inside the page: it can be opened anywhere and loads nothing from anywhere. */
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"

/** The board as one web page: the app itself, its fonts and pictures, all inside. */
export function pageOf(b: Board, snap: Snapshot, scene: (html: string, b: Board) => string): string {
  const board = forSharing(b)
  board.scenes = Object.fromEntries(Object.entries(board.scenes).map(([id, s]) => [id, s.kind === 'handmade' ? { ...s, html: scene(s.html, b) } : s]))
  const picture = (src: string) => { const f = resultFile(src); try { return f ? data(f, f.endsWith('.png') ? 'image/png' : 'image/jpeg') : '' } catch { return '' } }
  board.nodes = board.nodes.map(n => (n.results ? { ...n, results: n.results.map(r => (r.kind === 'picture' ? { ...r, src: picture(r.src) } : r.kind === 'compare' ? { ...r, before: picture(r.before), after: picture(r.after) } : r)) } : n))
  const assets = path.join(RENDERER, 'assets'), names = readdirSync(assets), read = (end: string) => names.filter(f => f.endsWith(end)).map(f => readFileSync(path.join(assets, f), 'utf8')).join('\n')
  const fonts = [board.look.type.display, board.look.type.body].map(k => FONTS[k].replace(/'/g, '')), text = JSON.stringify(board)
  const css = read('.css').replace(/@font-face\s*\{[^}]*\}/g, face => {
    const family = /font-family:\s*["']?([^;"']+)/.exec(face)?.[1]?.trim(), file = /url\(["']?\.?\/?([^"')]+\.woff2)["']?\)/.exec(face)?.[1]
    if (!family || !file || !fonts.includes(family) || !covers(/unicode-range:\s*([^;}]+)/.exec(face)?.[1], text)) return ''
    return face.replace(/src:[^;}]+/, `src:url(${data(path.join(assets, path.basename(file)), 'font/woff2')}) format("woff2")`)
  })
  const shared: Snapshot = { board, stage: { css: '', panels: [], hidden: [], hold: false, mini: false }, shelf: [], strings: snap.strings, looks: [], settings: { voice: false, sounds: false }, shared: true }
  const safe = (s: string) => s.replace(/<\/(script|style)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
  const title = board.title.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
  return `<!doctype html>
<html lang="${snap.strings}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>${title}</title><style>${safe(css)}</style></head>
<body><div id="root"></div><script type="application/json" id="board">${JSON.stringify(shared).replace(/</g, '\\u003c')}</script>
<script>window.diorama=(()=>{let s=JSON.parse(document.getElementById('board').textContent);const f=[],no=()=>{};return{snapshot:async()=>s,onState:x=>f.push(x),onCommand:no,onCheck:no,onPrint:no,checked:no,printed:no,act:a=>{if(a.type==='setting'){s={...s,settings:{...s.settings,...a.set}};f.forEach(x=>x(s))}if(a.type==='fullscreen'){if(a.on)document.documentElement.requestFullscreen().catch(no);else document.exitFullscreen().catch(no)}}}})()</script>
<script type="module">${safe(read('.js'))}</script></body></html>
`
}

export interface Sheet { image: string; title: string; say?: string | undefined; notes: { kind: string; text: string }[] }
/** Pictures with their words over them, one to a page. The words are real text. */
export async function printSheets(board: Board, strings: Snapshot['strings'], sheets: Sheet[], done: (send: () => void) => Promise<void>): Promise<Buffer> {
  const w = new BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: prefs({ backgroundThrottling: false }) })
  try {
    guard(w)
    await w.loadURL(`${ORIGIN}/index.html?check=1&print=1`)
    await done(() => w.webContents.send('print', { look: board.look, strings, sheets }))
    return await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 }, generateTaggedPDF: true })
  } finally { w.destroy() }
}
