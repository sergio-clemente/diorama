import { nativeImage } from 'electron'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { ResultChange } from '../shared/model'
import type { Board, Issue } from '../shared/types'
import { HOME } from './store'

const DIR = path.join(HOME, 'results'), MAX_BYTES = 30 * 1024 * 1024, MAX_SIDE = 2000
/** On this computer only: a network path would reach out to another one just by being looked at. */
const isLocal = (p: string): boolean => path.isAbsolute(p) && !/^[\\/]{2}/.test(p)
export const resultsDir = (board: string): string => path.join(DIR, board)
/** The file behind `/results/<board>/<name>`, for names this app gave. */
export function resultFile(pathname: string): string | null {
  const m = /^\/results\/([a-z0-9_-]{1,80})\/([a-f0-9]{16}\.(?:png|jpg))$/.exec(pathname)
  return m ? path.join(DIR, m[1]!, m[2]!) : null
}

/** Copies a picture beside the board, no larger than a screen needs. Answers with its address, or says why not. */
function copyIn(board: string, file: string): { src: string } | { problem: string } {
  if (!isLocal(file)) return { problem: `"${file.slice(0, 120)}" is not a full path on this computer.` }
  let bytes: Buffer
  try {
    const s = statSync(file)
    if (!s.isFile() || s.size > MAX_BYTES) return { problem: `"${path.basename(file)}" is not a picture under 30 MB.` }
    bytes = readFileSync(file)
  } catch { return { problem: `There is no file "${file.slice(0, 200)}".` } }
  const isPng = bytes.subarray(0, 4).toString('hex') === '89504e47', isJpg = bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
  let image = isPng || isJpg ? nativeImage.createFromBuffer(bytes) : nativeImage.createEmpty()
  if (image.isEmpty()) return { problem: `"${path.basename(file)}" is not a PNG or JPEG picture.` }
  const { width, height } = image.getSize(), k = MAX_SIDE / Math.max(width, height)
  if (k < 1) image = image.resize(width > height ? { width: MAX_SIDE, quality: 'best' } : { height: MAX_SIDE, quality: 'best' })
  const name = `${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.${isPng ? 'png' : 'jpg'}`, to = path.join(resultsDir(board), name)
  if (!existsSync(to)) { mkdirSync(resultsDir(board), { recursive: true }); writeFileSync(to, k < 1 ? (isPng ? image.toPNG() : image.toJPEG(88)) : bytes, { mode: 0o600 }) }
  return { src: `/results/${board}/${name}` }
}

/** What an agent sent as `results`, with every picture copied. */
export function takeResults(board: string, where: string, raw: unknown[], issues: Issue[]): ResultChange[] {
  const bad = (text: string) => { issues.push({ level: 'fix', where: `results of ${where}`, text }); return [] }
  return raw.slice(0, 12).flatMap<ResultChange>(x => {
    const r = (typeof x === 'object' && x ? x : {}) as Record<string, unknown>, s = (k: string) => (typeof r[k] === 'string' && (r[k] as string).trim() ? (r[k] as string).trim() : undefined)
    const title = s('title')?.slice(0, 90), id = (s('id') ?? title ?? '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60)
    if (!id) return bad('A result needs a `title`.')
    if (r.remove === true) return [{ id, remove: true }]
    if (!title) return bad('A result needs a `title`.')
    const picture = s('picture'), before = s('before'), after = s('after'), file = s('file')
    if (picture) { const p = copyIn(board, picture); return 'problem' in p ? bad(p.problem) : [{ id, title, kind: 'picture', src: p.src }] }
    if (before && after) {
      const a = copyIn(board, before), b = copyIn(board, after)
      return 'problem' in a ? bad(a.problem) : 'problem' in b ? bad(b.problem) : [{ id, title, kind: 'compare', before: a.src, after: b.src }]
    }
    if (file) return !isLocal(file) || !existsSync(file) ? bad(`There is no file "${file.slice(0, 200)}". Give its full path.`) : [{ id, title, kind: 'file', path: path.normalize(file) }]
    return bad('Give a `picture`, a `before` and an `after`, or a `file`, each as a full path.')
  })
}

/** Copies that no step shows any more go. */
export function sweepResults(b: Board): void {
  const used = new Set(b.nodes.flatMap(n => (n.results ?? []).flatMap(r => (r.kind === 'picture' ? [r.src] : r.kind === 'compare' ? [r.before, r.after] : []))).map(s => path.posix.basename(s)))
  let names: string[] = []
  try { names = readdirSync(resultsDir(b.id)) } catch { return }
  for (const n of names) if (/^[a-f0-9]{16}\.(png|jpg)$/.test(n) && !used.has(n)) rmSync(path.join(resultsDir(b.id), n), { force: true })
}
