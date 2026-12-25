import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import type { Board, ShelfItem } from '../shared/types'
import { progressOf } from '../shared/model'

export const HOME = process.env.DIORAMA_HOME || path.join(homedir(), '.diorama')
const BOARDS = path.join(HOME, 'boards')
mkdirSync(BOARDS, { recursive: true })

/** Written beside and renamed over, so a crash never leaves half a file. */
export function writeJson(file: string, data: unknown): void {
  const tmp = `${file}.tmp`
  writeFileSync(tmp, JSON.stringify(data), { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
}
export function readJson<T>(file: string): T | null {
  try { return JSON.parse(readFileSync(file, 'utf8')) as T } catch { return null }
}

const boards = new Map<string, Board>()
const dirty = new Set<string>()
let timer: NodeJS.Timeout | undefined
const safe = (id: string) => /^[a-z0-9_-]{1,80}$/.test(id)

export function loadBoards(examplesDir: string): void {
  for (const [dir, isExample] of [[examplesDir, true], [BOARDS, false]] as const) {
    let files: string[] = []
    try { files = readdirSync(dir).filter(f => f.endsWith('.json')) } catch { /* no examples shipped */ }
    for (const f of files) {
      const b = readJson<Board>(path.join(dir, f))
      if (b && safe(b.id) && Array.isArray(b.nodes)) boards.set(b.id, { ...b, live: false, busy: false, ...(isExample ? { isExample } : {}) })
    }
  }
}
/** When the person last looked at each board. */
const SEEN = path.join(HOME, 'seen.json')
const seen = new Map(Object.entries(readJson<Record<string, number>>(SEEN) ?? {}))
export const seenAt = (id: string): number | undefined => seen.get(id)
export function look(id: string, now: number): void { seen.set(id, now); seenDirty = true; timer ??= setTimeout(flushBoards, 400) }
let seenDirty = false
export const getBoard = (id: string | undefined): Board | undefined => (id ? boards.get(id) : undefined)

export function putBoard(b: Board): void {
  boards.set(b.id, b)
  if (b.isExample || !safe(b.id)) return
  dirty.add(b.id)
  timer ??= setTimeout(flushBoards, 400)
}
export function flushBoards(): void {
  clearTimeout(timer)
  timer = undefined
  for (const id of dirty) { const b = boards.get(id); if (b) writeJson(path.join(BOARDS, `${id}.json`), b) }
  dirty.clear()
  if (seenDirty) { seenDirty = false; writeJson(SEEN, Object.fromEntries([...seen].filter(([id]) => boards.has(id)))) }
}
/** Takes a board away for good. `bin` puts its file in the system's recycle bin. */
export async function dropBoard(id: string, bin: (file: string) => Promise<void>): Promise<void> {
  if (!safe(id) || boards.get(id)?.isExample) return
  flushBoards()
  const file = path.join(BOARDS, `${id}.json`)
  if (existsSync(file)) await bin(file)
  const pictures = path.join(HOME, 'results', id)
  if (existsSync(pictures)) await bin(pictures)
  boards.delete(id); dirty.delete(id)
}
export function shelf(): ShelfItem[] {
  return [...boards.values()]
    .sort((a, b) => Number(b.live) - Number(a.live) || Number(a.isExample ?? false) - Number(b.isExample ?? false) || b.updatedAt - a.updatedAt)
    .map(b => {
      const sky = b.look.backdrop.find(l => l.kind === 'sky')
      return { id: b.id, title: b.title, live: b.live, progress: progressOf(b), updatedAt: b.updatedAt, ...(b.isExample ? { isExample: true } : {}), ...(b.archived ? { archived: true } : {}), ...(!b.isExample && (b.nodes.some(n => n.state === 'waiting' && !b.asks.some(a => a.node === n.id && a.answer !== undefined)) || b.asks.some(a => a.answer === undefined)) ? { needsYou: true } : {}), colors: [...(sky?.kind === 'sky' ? sky.colors : [b.look.palette.surface]).slice(0, 3), ...b.tracks.slice(0, 4).map(t => t.color)] }
    })
}
