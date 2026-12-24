import { build as bundle } from 'esbuild'
import { build as vite } from 'vite'
import react from '@vitejs/plugin-react'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
const out = 'plugin/app'
rmSync(out, { recursive: true, force: true })
mkdirSync(`${out}/examples`, { recursive: true })
const node = { bundle: true, platform: 'node', format: 'cjs', target: 'node22', external: ['electron'], logLevel: 'warning' }
await Promise.all([
  bundle({ ...node, entryPoints: ['src/main/index.ts'], outfile: `${out}/main.cjs` }),
  bundle({ ...node, entryPoints: ['src/preload/index.ts'], outfile: `${out}/preload.cjs` }),
  vite({ root: 'src/renderer', base: './', logLevel: 'warn', plugins: [react()], build: { outDir: '../../plugin/app/renderer', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } }),
])
// Every browser this runs in reads woff2.
for (const f of readdirSync(`${out}/renderer/assets`)) if (f.endsWith('.woff')) rmSync(`${out}/renderer/assets/${f}`)
execFileSync(process.execPath, ['tools/examples.mjs'], { stdio: 'inherit' })
for (const f of readdirSync('examples')) if (f.endsWith('.json')) cpSync(`examples/${f}`, `${out}/examples/${f}`)
for (const f of ['diorama.ico', 'diorama.png']) cpSync(`src/icon/${f}`, `${out}/${f}`)
// Each font and library travels with its licence.
mkdirSync(`${out}/licenses`)
const licensed = [...readdirSync('node_modules/@fontsource-variable').map(f => [`@fontsource-variable/${f}`, `font-${f}`]), ...readdirSync('node_modules/@fontsource').map(f => [`@fontsource/${f}`, `font-${f}`]), ['react', 'react'], ['react-dom', 'react-dom'], ['motion', 'motion']]
for (const [from, to] of licensed) cpSync(`node_modules/${from}/${readdirSync(`node_modules/${from}`).find(f => /^licen[sc]e/i.test(f))}`, `${out}/licenses/${to}.txt`)
