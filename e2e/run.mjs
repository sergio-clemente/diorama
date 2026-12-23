import { spawn } from 'node:child_process'
// The live test first, then the pictures: together they would only slow each other down.
for (const f of ['e2e/live.mjs', 'e2e/look.mjs']) await new Promise(done => spawn(process.execPath, [f], { stdio: 'inherit' }).on('exit', c => { if (c) process.exitCode = 1; done() }))
