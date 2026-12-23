/**
 * Starts the Diorama window, or installs what it runs on. Run by the plugin, only after the user typed `/diorama`.
 *   node launch.mjs            starts the window and leaves it running on its own
 *   node launch.mjs install    puts Electron in ~/.diorama/runtime (from the npm registry)
 * Exit codes: 0 done, 3 Electron is not installed, 1 anything else.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ELECTRON = '45.7.0'
const here = path.dirname(fileURLToPath(import.meta.url))
const home = process.env.DIORAMA_HOME || path.join(homedir(), '.diorama')
const runtime = path.join(home, 'runtime')

function electronIn(modules) {
  try {
    const dir = path.join(modules, 'electron')
    const exe = path.join(dir, 'dist', readFileSync(path.join(dir, 'path.txt'), 'utf8').trim())
    return existsSync(exe) ? exe : null
  } catch { return null }
}
const find = () => (process.env.DIORAMA_ELECTRON !== undefined ? (existsSync(process.env.DIORAMA_ELECTRON) ? process.env.DIORAMA_ELECTRON : null) : electronIn(path.join(runtime, 'node_modules')) ?? electronIn(path.join(here, '..', 'node_modules')))

if (process.argv[2] === 'install') {
  mkdirSync(runtime, { recursive: true })
  writeFileSync(path.join(runtime, 'package.json'), '{ "name": "diorama-runtime", "private": true }\n')
  // Every word of this command is fixed, so a shell (which npm needs on Windows) has nothing to misread.
  const npm = spawnSync(`npm install electron@${ELECTRON} --save-exact --no-audit --no-fund --ignore-scripts`, { cwd: runtime, shell: true, encoding: 'utf8' })
  if (npm.status === 0) spawnSync(process.execPath, [path.join('node_modules', 'electron', 'install.js')], { cwd: runtime, encoding: 'utf8' })
  if (electronIn(path.join(runtime, 'node_modules'))) process.exit(0)
  console.error((npm.stderr || npm.stdout || String(npm.error ?? 'Electron did not unpack.')).trim().slice(-600))
  process.exit(1)
}

const exe = find()
if (!exe) process.exit(3)
const env = { ...process.env }
// Set inside some editors: with it, Electron would run as plain Node and open nothing.
delete env.ELECTRON_RUN_AS_NODE
spawn(exe, [path.join(here, 'app', 'main.cjs')], { detached: true, stdio: 'ignore', cwd: here, env }).unref()
