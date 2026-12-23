/** Turns the examples, written as an agent sends them, into boards. Fails when one of them breaks a rule. */
import { build } from 'esbuild'
import { readdirSync, writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const tmp = path.resolve('node_modules/.cache-model.mjs')
await build({ entryPoints: ['src/shared/model.ts'], bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'warning' })
const m = await import(pathToFileURL(tmp).href)
rmSync(tmp)
const T = Date.UTC(2026, 11, 23, 18), min = n => T - n * 60_000
let bad = 0
for (const f of readdirSync('examples/src')) {
  const x = await import(pathToFileURL(path.resolve('examples/src', f)).href)
  let { board, issues } = m.applyBoard(m.newBoard(x.board.title, T, x.id), x.board, T)
  issues = issues.filter(i => i.level === 'fix')
  for (const s of [...x.scenes].reverse()) { const r = m.applyScene(board, s, T); board = r.board; issues.push(...r.issues.filter(i => i.level === 'fix')) }
  board = { ...board, updatedAt: T - (x.order ?? 9), live: false, busy: false, isExample: true,
    agents: x.people.map(({ from, to, ...p }) => ({ ...p, startedAt: min(from), endedAt: min(to ?? 0) })),
    nodes: board.nodes.map(n => { const t = x.times[n.id]; const { startedAt, endedAt, ...rest } = n; return { ...rest, ...(t ? { startedAt: min(t[0]), ...(t[1] !== undefined ? { endedAt: min(t[1]) } : {}) } : {}) } }) }
  for (const i of issues) { bad++; console.error(`${f}: ${i.where}: ${i.text}`) }
  writeFileSync(`examples/${path.parse(f).name}.json`, `${JSON.stringify(board)}\n`)
}
process.exitCode = bad ? 1 : 0
