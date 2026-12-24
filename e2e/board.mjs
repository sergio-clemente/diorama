/** Pictures of any saved board, from a copy: `node e2e/board.mjs <file.json> <name>`. */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { start } from './drive.mjs'
const [file, name = 'board'] = process.argv.slice(2)
const home = mkdtempSync(path.join(tmpdir(), 'diorama-')), id = JSON.parse(readFileSync(file, 'utf8')).id ?? path.basename(file, '.json')
mkdirSync(path.join(home, 'boards')); copyFileSync(file, path.join(home, 'boards', path.basename(file)))
const s = await start({ env: { DIORAMA_HOME: home, DIORAMA_BOARD: id } })
try { await s.wait(900); await s.shot(name) } finally { await s.app.close() }
if (s.errors.length) { console.error(s.errors); process.exitCode = 1 }
