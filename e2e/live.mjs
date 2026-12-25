/** The real window, driven the way the plugin drives it: `node e2e/live.mjs [part]`. Without a part, all at once. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { start } from './drive.mjs'
import { board, scenes } from '../examples/src/microservices.mjs'
import * as journal from '../examples/src/journal.mjs'
import * as island from '../examples/src/island.mjs'
import * as paper from '../examples/src/paper.mjs'
import * as europe from '../examples/src/europe.mjs'

async function linked(o) {
  const s = await start(o)
  const link = JSON.parse(readFileSync(path.join(s.home, 'link.json'), 'utf8')), base = `http://127.0.0.1:${link.port}`
  const headers = { authorization: `Bearer ${link.token}`, 'content-type': 'application/json' }
  const post = (p, body) => fetch(base + p, { method: 'POST', headers, body: JSON.stringify({ session: 's1', ...body }) }).then(r => r.json())
  const call = (tool, input, agent) => post('/v1/call', { tool, input, ...(agent ? { agent } : {}) })
  const events = (...e) => post('/v1/events', { events: e })
  const heard = [], stop = new AbortController()
  const listen = async () => {
    const r = await fetch(`${base}/v1/listen?session=s1`, { headers, signal: stop.signal })
    void (async () => { const d = new TextDecoder(); let c = ''; for await (const b of r.body) { c += d.decode(b); for (let i; (i = c.indexOf('\n')) >= 0; c = c.slice(i + 1)) if (c.slice(0, i).trim()) heard.push(JSON.parse(c.slice(0, i))) } })().catch(() => {})
  }
  const until = async (f, what) => { for (let i = 0; i < 80; i++) { const v = await f(); if (v) return v; await s.wait(50) } assert.fail(`never happened: ${what}`) }
  const bounds = () => s.app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => x.isVisible()); return { ...w.getBounds(), top: w.isAlwaysOnTop(), opacity: w.getOpacity() } })
  /** Presses something inside the closed card that holds approvals, which no page script can reach. */
  const pressSealed = async label => {
    const cdp = await s.page.context().newCDPSession(s.page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true })
    const walk = n => { const t = (n.children ?? []).map(c => c.nodeValue ?? '').join(''); if (n.nodeName === 'BUTTON' && t.trim() === label) return n; for (const c of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) { const f = walk(c); if (f) return f } }
    const node = walk(root); assert.ok(node, `no "${label}" button`)
    const { model } = await cdp.send('DOM.getBoxModel', { nodeId: node.nodeId }), q = model.content
    await s.page.mouse.click((q[0] + q[4]) / 2, (q[1] + q[5]) / 2)
  }
  return { ...s, base, headers, post, call, events, heard, listen, until, bounds, pressSealed, close: async () => { stop.abort(); await s.app.close() } }
}
/** A scaled screen rounds a window's size by a pixel or two. */
const near = (a, b) => Math.abs(a - b) <= 4
const small = { title: 'Small plan', nodes: [{ id: 'one', title: 'First step', text: 'Begin here.' }, { id: 'two', title: 'Second step' }], edges: [{ from: 'one', to: 'two' }] }

/** A board and each of its scenes, sent as an agent sends them: the checks must find nothing to fix. */
async function whole(s, x) {
  let r = await s.call('board', x.board)
  assert.doesNotMatch(r.text, /To fix/, r.text)
  for (const y of [...x.scenes].reverse()) { r = await s.call('scene', y); assert.match(r.text, /is on the board/); assert.doesNotMatch(r.text, /To fix/, `${y.scene.id}: ${r.text}`) }
  r = await s.call('board', { nodes: [{ id: 'bad', title: 'Bad picture', picture: '<svg viewBox="0 0 9 9"><path d="M0 0"</svg>', at: { col: 0, row: 6 } }, { id: 'worse', title: 'No picture', picture: 'https://example.com/a.png', at: { col: 1, row: 6 } }] })
  assert.match(r.text, /bad: This SVG does not draw/); assert.match(r.text, /worse: A picture is one/)
}
const parts = {
  async drawing(s) {
    await s.post('/v1/open', { title: 'Fernway', fresh: true })
    await s.wait(300); await s.shot('live-empty')
    let r = await s.call('board', board)
    assert.match(r.text, /16 nodes, 9 stops/); assert.doesNotMatch(r.text, /To fix/)
    for (const x of [...scenes].reverse()) { r = await s.call('scene', x); assert.match(r.text, /is on the board/); assert.doesNotMatch(r.text, /To fix/, `${x.scene.id}: ${r.text}`) }
    r = await s.call('look', { scene: 'talk-map', picture: true })
    assert.ok(r.image.length > 20_000, 'a picture came back')
    r = await s.call('board', { nodes: [{ id: 'a-very-long-one', title: 'This title is far too long to ever fit on one small plate' }], look: { palette: { muted: '#E0E0E0' } } })
    assert.match(r.text, /under 44/); assert.match(r.text, /contrast/)
    r = await s.call('scene', { scene: { id: 'broken', kind: 'map', title: 'Broken', parts: [{ id: 'a', title: 'A' }], links: [{ from: 'a', to: 'nowhere' }] } })
    assert.match(r.text, /One end is not a part/)
  },
  journal: s => whole(s, journal),
  island: s => whole(s, island),
  /** Drawings standing on a tilted map, and a step moved by hand there. */
  async tilted(s) {
    await whole(s, europe)
    let r = await s.call('board', { nodes: [{ id: 'bad', remove: true }, { id: 'worse', at: { col: europe.board.nodes[9].at.col + 0.2, row: europe.board.nodes[9].at.row + 0.2 }, title: 'Too close to Rome', picture: null }] })
    assert.match(r.text, /rome, worse: The title of one covers/)
    await s.call('board', { nodes: [{ id: 'worse', remove: true }] }); await s.page.click('button:has-text("See everything")'); await s.wait(1300)
    await s.page.click('button:has-text("Arrange")')
    const foot = () => s.page.evaluate(() => { const r = document.querySelector('[data-node="rome"] .plate').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }), p = await foot()
    await s.page.mouse.move(p.x, p.y); await s.page.mouse.down(); await s.page.mouse.move(p.x - 60, p.y + 10, { steps: 4 }); await s.page.mouse.move(p.x - 130, p.y + 30, { steps: 4 }); await s.wait(80); await s.shot('tilted-drag'); await s.page.mouse.up()
    await s.until(async () => { const z = await foot(); return z.x < p.x - 60 && Math.hypot(z.x - p.x + 130, z.y - p.y - 30) < 70 }, 'the step stands near where it was put')
    // The floor has no edge: it covers the window from corner to corner, however far one goes.
    const covers = () => s.page.evaluate(() => { const r = document.querySelector('.endless rect:last-child').getBoundingClientRect(); return r.left < 0 && r.top < 0 && r.right > innerWidth && r.bottom > innerHeight })
    assert.ok(await covers()); assert.equal(await s.page.locator('.ground.fading').count(), 1)
    await s.page.mouse.move(700, 450); for (let i = 0; i < 12; i++) await s.page.mouse.wheel(0, 300)
    await s.wait(500); assert.ok(await covers(), 'the floor reaches past the window when seen from far away'); await s.shot('tilted-far')
    r = await s.call('board', { look: { floor: { pattern: 'marble' } } }); assert.match(r.text, /look\.floor: Write it as/)
    await s.call('board', { look: { floor: { pattern: 'dots', color: '#2B6289' } } }); assert.equal(await s.page.locator('.endless circle').count(), 16)
    await s.call('board', { look: { floor: null } }); assert.equal(await s.page.locator('.endless').count(), 0)
    const seenAs = async () => (await (await fetch(`${s.base}/v1/hello?session=s1`, { headers: s.headers })).json())
    assert.deepEqual(await seenAs(), { version: 1, board: true, deep: true })
    // The angle can be taken away again.
    r = await s.call('board', { look: { tilt: false, ground: null }, nodes: europe.board.nodes.map((n, i) => ({ id: n.id, at: { col: i, row: i % 2 } })) }); assert.equal(await s.page.locator('.world.tilted').count(), 0); assert.equal((await seenAs()).deep, false)
  },
  /** Another journey: the old map fades and slides out, the new one fades and slides in, and nothing spins. */
  async pages(s) {
    const { lap } = { lap: ['a', 'b', 'c', 'd'].map(id => ({ id, title: 'Lap ' + id, state: 'planned' })) }
    await s.call('board', { title: 'Two', journeys: [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }], nodes: [{ id: 'x', title: 'Start', journey: 'one' }, { id: 'y', title: 'Middle', journey: 'one' }, ...lap.map(n => ({ ...n, journey: 'two' }))], edges: [{ from: 'x', to: 'y' }], loops: [{ id: 'l', title: 'Laps', steps: ['a', 'b', 'c', 'd'] }] })
    await s.page.waitForSelector('.journeys'); await s.wait(600)
    /** Presses the key and writes down every frame of the change. */
    const go = key => s.page.evaluate(key => new Promise(done => {
      const seen = [], began = performance.now(), of = q => { const e = document.querySelector(q); if (!e) return null; const c = getComputedStyle(e), m = new DOMMatrix(c.transform), moved = [...e.querySelectorAll('.world')].map(w => getComputedStyle(w)); return { x: parseFloat(moved[0].translate) || 0, spin: m.b || moved.some(w => w.rotate !== 'none' || new DOMMatrix(w.transform).b) ? 1 : 0, k: m.a, still: m.e === 0, o: Number(c.opacity) } }
      const look = () => { seen.push({ in: of('.turned'), out: of('.leaving') }); if (performance.now() - began < 900) requestAnimationFrame(look); else done(seen) }
      dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true })); requestAnimationFrame(look)
    }), key)
    const check = (seen, way) => {
      const come = seen.map(f => f.in).filter(Boolean), gone = seen.map(f => f.out).filter(Boolean)
      assert.ok(come.length > 5 && gone.length > 3, `both maps are seen: ${come.length} ${gone.length}`)
      assert.ok([...come, ...gone].every(f => !f.spin && f.still), 'nothing turns round, and the view itself stays')
      assert.ok(come.some(f => f.o < 0.9 && f.x * way > 1), 'the new one fades and slides in'); assert.ok(gone.some(f => f.o < 0.9 && f.x * way < -1), 'the old one fades and slides out')
      assert.deepEqual([come.at(-1).x, come.at(-1).o, seen.at(-1).out], [0, 1, null])
    }
    check(await go('ArrowRight'), 1); check(await go('ArrowLeft'), -1)
    // Pressed again and again, only one old map is ever there.
    for (let i = 0; i < 6; i++) await s.page.keyboard.press(i % 2 ? 'Shift+ArrowLeft' : 'Shift+ArrowRight')
    assert.ok(await s.page.locator('.leaving').count() <= 1); await s.wait(600); assert.equal(await s.page.locator('.stagehost').count(), 1)
    // Another way, when the user asks for it.
    await s.call('board', { look: { turn: 'zoom' } }); const near = (await go('ArrowRight')).map(f => f.in).filter(Boolean); assert.ok(near.every(f => f.x === 0) && near.some(f => f.k < 0.999))
    await s.call('board', { look: { turn: 'none' } }); const still = await go('ArrowLeft'); assert.ok(still.every(f => !f.out && (!f.in || f.in.o === 1)))
  },
  /** A flat board is turned by its look alone, and keeps all of its steps. */
  async turned(s) {
    const seenAs = async () => (await (await fetch(`${s.base}/v1/hello?session=s1`, { headers: s.headers })).json())
    let r = await whole(s, island); assert.equal((await seenAs()).deep, false); const steps = await s.page.locator('.node').count()
    r = await s.call('board', { look: { tilt: true, ground: null, backdrop: [{ kind: 'sky', colors: ['#1C6E7C', '#2A8C95'] }], floor: { pattern: 'waves', line: '#6FB7BD' } } })
    await s.wait(900); await s.shot('turned'); assert.equal(await s.page.locator('.world.tilted .node').count(), steps); assert.equal((await seenAs()).deep, true); assert.match(r.text, /acts, tickets: The title of one covers/)
    await s.call('board', { look: { tilt: false, floor: null } }); assert.equal(await s.page.locator('.world.tilted').count(), 0)
  },
  /** Blocks on a tilted floor: pressed, moved by hand, warned about, and seen from far away. */
  async blocks(s) {
    await whole(s, paper)
    await s.call('board', { nodes: [{ id: 'bad', remove: true }, { id: 'worse', remove: true }] }); await s.wait(500)
    let r = await s.call('board', { edges: [{ from: 'compare', to: 'open', label: 'every single one is equal' }] })
    assert.match(r.text, /There is no room for "every single one is equal"/)
    const middle = id => s.page.evaluate(i => { const r = document.querySelector(`[data-node="${i}"] .top`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, id)
    let p = await middle('rest')
    await s.page.mouse.click(p.x, p.y); await s.page.waitForSelector('.inspector h2:has-text("Leave the old be")'); await s.page.click('.inspector .close')
    await s.page.click('button:has-text("See everything")'); await s.wait(1300)
    await s.page.click('button:has-text("Arrange")')
    // One row further back on the floor is up and to the right on the screen.
    p = await middle('rest'); const q = await middle('open'), row = 216 / 244, by = { x: (q.x - p.x) * -row, y: (q.y - p.y) * row }
    await s.page.mouse.move(p.x, p.y); await s.page.mouse.down(); await s.page.mouse.move(p.x + by.x / 2, p.y + by.y / 2, { steps: 4 }); await s.page.mouse.move(p.x + by.x, p.y + by.y, { steps: 4 }); await s.wait(100); await s.shot('blocks-drag'); await s.page.mouse.up()
    await s.until(async () => { const z = await middle('rest'); return Math.hypot(z.x - p.x - by.x, z.y - p.y - by.y) < 8 }, 'the block stands where it was put')
    await s.page.click('button:has-text("Finish"), .arranging .button')
    await s.call('board', { journeys: [{ id: 'main', title: 'The move' }, { id: 'later', title: 'Afterwards' }], nodes: paper.board.nodes.map(n => ({ id: n.id, journey: 'main' })) })
    r = await s.call('board', { journey: 'later', nodes: ['Ask what was missed', 'Write it down', 'Tell the others', 'Rest'].map((title, i) => ({ id: `l${i}`, title, track: 'new' })), edges: [0, 1, 2].map(i => ({ from: `l${i}`, to: `l${i + 1}` })) })
    assert.doesNotMatch(r.text, /runs through|covers the|cut off/, r.text)
    await s.call('window', { asked: true, view: 'atlas' }); await s.page.waitForSelector('.atlas'); await s.wait(500); await s.shot('blocks-atlas')
    // Rounder on request: only the corners change, and every title still fits.
    for (const corner of [0, 28]) { r = await s.call('board', { look: { corner } }); assert.doesNotMatch(r.text, /cut off|runs through|covers the/, `corner ${corner}: ${r.text}`) }
    // The same plan with a ring in it.
    r = await s.call('board', { title: 'Round', fresh: true, look: { node: 'block', edge: 'curve' }, nodes: ['Plan it', 'Build', 'Test', 'Repair', 'Ship it'].map((title, i) => ({ id: `r${i}`, title, state: i ? 'planned' : 'done' })), edges: [{ from: 'r0', to: 'r1' }, { from: 'r2', to: 'r4' }], loops: [{ id: 'hold', title: 'Make it hold', steps: ['r1', 'r2', 'r3'], until: 'all the tests pass', past: [{ at: '2026-12-21T17:00', score: '7 of 10' }] }] })
    assert.doesNotMatch(r.text, /lies over|runs through|same place/, r.text)
  },
  /** Plans that are hard to draw, in each style of line: every title and picture stays clear. */
  async room(s) {
    const pic = '<svg viewBox="0 0 138 100"><path d="M10 100V20H128V100Z" fill="#8a7"/></svg>'
    const nodes = Array.from({ length: 9 }, (_, i) => ({ id: `n${i}`, title: ['Ask the whole town first', 'Paint', 'Build a very long wooden bridge'][i % 3], picture: pic, at: { col: i % 3, row: Math.floor(i / 3) } }))
    const edges = [[0, 1], [0, 2], [0, 4], [0, 8], [1, 5], [3, 5], [3, 1], [6, 2], [6, 7], [4, 7], [2, 8], [7, 5]].map(([a, b]) => ({ from: `n${a}`, to: `n${b}` }))
    for (const [node, edge, tilt = false] of [['station', 'trail'], ['card', 'curve'], ['station', 'transit'], ['block', 'curve'], ['card', 'trail', true]]) {
      const r = await s.call('board', { title: 'Room', look: { node, edge, tilt }, nodes, edges })
      assert.doesNotMatch(r.text, /runs through|covers the/, `${edge}: ${r.text}`)
      await s.wait(300); await s.shot(`room-${node === 'block' ? node : edge}${tilt ? '-tilt' : ''}`)
      if (edge === 'transit') continue
      const plain = await s.call('board', { look: { node, edge }, nodes: nodes.map(n => ({ id: n.id, picture: null })), edges })
      assert.doesNotMatch(plain.text, /runs through|covers the/, `plain ${edge}: ${plain.text}`)
      await s.wait(300); await s.shot(`room-plain-${edge}`)
    }
    const r = await s.call('board', { nodes: [{ id: 'n4', at: { col: 1, row: 0.5 } }] })
    assert.match(r.text, /n1, n4: The title of one covers|n4, n1: The title of one covers/)
  },
  /** Two journeys: a page, a map and a presentation for each. */
  async journeys(s) {
    const row = (p, n, r) => ({ nodes: Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, title: `${p === 'a' ? 'Art' : 'Game'} ${i + 1}`, text: 'What it is.', state: 'done', at: { col: i, row: r } })), edges: Array.from({ length: n - 1 }, (_, i) => ({ from: `${p}${i}`, to: `${p}${i + 1}` })) })
    const [a, g] = [row('a', 5, 0), row('g', 4, 8)], sign = i => s.page.locator('.journeys .sign').nth(i), now = () => s.page.locator('.journeys [aria-current=page] b').first().textContent(), seen = () => s.page.locator('.world .node').count(), title = () => s.page.locator('.caption h1').textContent()
    let r = await s.call('board', { title: 'Two', nodes: [...a.nodes, ...g.nodes], edges: [...a.edges, ...g.edges], story: [{ id: 'one', title: 'The art', node: 'a0' }, { id: 'two', title: 'The game', node: 'g1' }] })
    assert.match(r.text, /2 journeys, 9 nodes/); assert.match(r.text, /journeys without a name/); assert.doesNotMatch(r.text, /To fix/)
    await s.page.waitForSelector('.journeys'); await s.wait(300)
    assert.deepEqual([await now(), await seen()], ['Journey 1', 5])
    r = await s.call('board', { journeys: [{ id: 'art', title: 'A world in colour' }, { id: 'game', title: 'A fair game' }], nodes: [{ id: 'a0', journey: 'art' }, { id: 'g0', journey: 'game' }] })
    assert.doesNotMatch(r.text, /without a name|To fix/)
    await s.until(async () => (await now()) === 'A world in colour', 'the name'); await s.wait(500); await s.shot('journeys-overview')
    await sign(1).click(); await s.wait(600); assert.deepEqual([await now(), await seen()], ['A fair game', 4]); await s.shot('journeys-second')
    // Every step of the game is in the window, though it was drawn far below.
    assert.ok(await s.page.evaluate(() => [...document.querySelectorAll('.node .plate')].every(e => { const q = e.getBoundingClientRect(); return q.top > 90 && q.bottom < innerHeight && q.left > 0 && q.right < innerWidth })), 'fits the page')
    // Each is presented by itself, and is left where the reader was.
    await s.page.click('.views button:nth-child(2)'); await s.wait(300)
    assert.equal(await s.page.locator('.strip li').count(), 4, 'step by step, only this journey'); assert.equal(await title(), 'Game 1')
    await s.page.keyboard.press('ArrowRight'); assert.equal(await title(), 'The game', "the agent's own stop"); await s.wait(1200); await s.shot('journeys-present')
    await s.page.keyboard.press('Shift+ArrowLeft'); await s.wait(300); assert.equal(await title(), 'The art'); assert.equal(await s.page.locator('.strip li').count(), 5)
    for (let i = 0; i < 9; i++) await s.page.keyboard.press('ArrowRight')
    await s.wait(100); assert.equal(await title(), 'Art 5', 'stays on its journey')
    await s.page.click('.caption .button:has-text("Next journey: A fair game")'); await s.wait(300); assert.equal(await title(), 'The game')
    // The agent adds a third and turns to it.
    r = await s.call('board', { journeys: [{ id: 'sound', title: 'Sound and music' }], journey: 'sound', nodes: [{ id: 's0', title: 'Listen' }, { id: 's1', title: 'Record', state: 'working' }, { id: 's2', title: 'Mix' }], edges: [{ from: 's0', to: 's1' }, { from: 's1', to: 's2' }], story: [{ title: 'Why sound' }, { title: 'Record it', node: 's1' }, { title: 'And then', node: 's2' }] })
    assert.match(r.text, /3 journeys, 12 nodes, 5 stops/); assert.doesNotMatch(r.text, /To fix/); assert.equal(await now(), 'A fair game', 'a new page does not turn by itself')
    assert.equal((await s.call('window', { asked: true, go: { journey: 'nowhere' } })).isError, true)
    await s.call('window', { asked: true, go: { journey: 'sound' } }); await s.wait(500); assert.deepEqual([await now(), await title()], ['Sound and music', 'Why sound'])
    await s.call('window', { asked: true, view: 'overview', go: { node: 'a3' } }); await s.wait(700); assert.equal(await now(), 'A world in colour')
    await s.call('window', { asked: true, stop: 'two' }); await s.wait(500); assert.deepEqual([await now(), await title()], ['A fair game', 'The game'])
    r = await s.call('look', { journey: 'sound', picture: true }); assert.ok(r.image.length > 20_000)
    // A narrow window folds the signs into a list.
    await s.wait(2700); await s.page.keyboard.press('1'); await s.wait(100); assert.equal(await s.page.locator('.views [aria-selected=true]').textContent(), 'Overview', 'the first key after a rest counts'); await s.page.keyboard.press('2'); await s.call('window', { asked: true, size: { width: 700, height: 700 } }); await s.wait(500)
    await s.page.click('.journeys [aria-expanded]'); await s.wait(200); await s.shot('journeys-narrow'); await s.page.click('.journeys li:nth-child(3) button'); await s.wait(400); assert.equal(await now(), 'Sound and music')
    r = await s.call('board', { journeys: [{ id: 'sound', remove: true }] }); await s.wait(300); assert.match(r.text, /2 journeys, 9 nodes/); assert.equal(await s.page.locator('.world .node').count() > 3, true)
  },
  /** The person comes back: news, the way it went, and steps nobody works on. */
  async back(s) {
    const names = ['Ask', 'Draw', 'Build', 'Paint', 'Open']
    await s.call('board', { title: 'Shed', nodes: names.map((title, i) => ({ id: title.toLowerCase(), title, at: { col: i, row: 0 } })), edges: names.slice(1).map((x, i) => ({ from: names[i].toLowerCase(), to: x.toLowerCase() })) })
    const busy = on => s.events({ kind: 'busy', on }), text = q => s.page.locator(q).innerText()
    await busy(true); await s.wait(500); await s.page.mouse.move(700, 200); await s.wait(1700); assert.equal(await s.page.locator('.news').count(), 0)
    const say = u => s.call('update', { updates: [u] })
    await say({ node: 'ask', state: 'done' }); await s.wait(2100); await say({ node: 'draw', state: 'working' }); await s.wait(2100); await say({ node: 'draw', state: 'done' }); await say({ node: 'build', state: 'working', now: 'Sawing' })
    await s.page.mouse.move(720, 220); await s.page.waitForSelector('.news')
    await s.until(async () => /3 steps have news/.test(await text('.news')), 'three steps with news'); assert.equal(await s.page.locator('.node.fresh').count(), 3); await s.wait(1200); await s.shot('back-news')
    await s.page.click('.news .button'); await s.page.waitForSelector('.replay'); await s.wait(60)
    assert.equal(await s.page.locator('.node[data-state=done]').count(), 0, 'begins before the news')
    await s.wait(2300); await s.shot('back-replay')
    await s.until(async () => /2 of 5 done/.test(await text('.replay')), 'the end of the replay')
    await s.page.keyboard.press('ArrowLeft'); await s.page.keyboard.press('ArrowLeft'); assert.match(await text('.replay'), /1 of 5 done/)
    await s.page.keyboard.press('Escape'); await s.page.waitForSelector('.progress'); assert.equal(await s.page.locator('.news').count(), 0, 'told once')
    // The turn ends with a step still "working": the board says so at once, and Claude hears of it once.
    assert.equal(await s.page.locator('.breath').count(), 1)
    const r = await busy(false); assert.match(r.remind, /"Build" \(build\) still says "working"/)
    await s.until(async () => (await text('[data-node=build] small')) === 'Paused', 'paused'); assert.equal(await s.page.locator('.breath').count(), 0); await s.shot('back-paused')
    assert.equal((await s.post('/v1/events', { events: [] })).remind, undefined); assert.equal(s.heard.length, 0)
  },
  /** The person changes the board with their own hands. */
  async hands(s) {
    const pic = '<svg viewBox="0 0 138 100"><path d="M10 100V20H128V100Z" fill="#8a7"/></svg>'
    await s.call('board', { title: 'Hands', nodes: ['One', 'Two', 'Three', 'Four', 'Five'].map((title, i) => ({ id: title.toLowerCase(), title, picture: i % 2 ? pic : undefined })).concat({ id: 'stray', title: 'Stray thought' }), edges: [['one', 'two'], ['two', 'three'], ['three', 'four'], ['four', 'five']].map(([from, to]) => ({ from, to })) })
    await s.wait(500); assert.equal(await s.page.locator('.tray').count(), 1); await s.shot('hands-tray')
    const at = id => s.page.locator(`[data-node=${id}]`).evaluate(e => [parseFloat(e.style.left) / 244, parseFloat(e.style.top) / 216])
    const grab = async (id, dx, dy, end = true) => { const b = await s.page.locator(`[data-node=${id}] .plate`).boundingBox(), k = await s.page.locator('.world').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a), x = b.x + b.width / 2, y = b.y + 12; await s.page.mouse.move(x, y); await s.page.mouse.down(); await s.page.mouse.move(x + 20, y + 10); await s.page.mouse.move(x + dx * 244 * k, y + dy * 216 * k, { steps: 6 }); if (end) await s.page.mouse.up() }
    await s.page.click('.corner .button:has-text("Arrange")')
    await grab('three', 0.06, 1.04, false); await s.wait(100); assert.equal(await s.page.locator('.target[data-ok=true]').count(), 1); await s.shot('hands-drag'); await s.page.mouse.up(); await s.wait(300)
    assert.deepEqual(await at('three'), [2, 1], 'put on the grid'); assert.deepEqual(await at('four'), [3, 0], 'the others stay')
    await grab('five', -1, 0); await s.wait(300); assert.deepEqual(await at('five'), [4, 0], 'not on top of another'); assert.match(await s.page.innerText('.toast'), /no room/)
    await s.page.focus('[data-node=five] .nodebutton'); await s.page.keyboard.press('ArrowDown'); await s.wait(300); assert.deepEqual(await at('five'), [4, 1])
    await s.page.keyboard.press('Control+z'); await s.wait(300); assert.deepEqual(await at('five'), [4, 0], 'taken back')
    await s.page.click('.arranging .button'); await s.page.click('[data-node=two] .nodebutton'); await s.wait(500)
    await s.page.click('.inspector .title button'); await s.page.fill('.inspector .namefield', 'Second'); await s.page.keyboard.press('Enter'); await s.wait(200)
    assert.equal(await s.page.innerText('[data-node=two] .plate b'), 'Second'); await s.shot('hands-inspector')
    let r = await s.call('board', { nodes: [{ id: 'two', title: 'Agent name' }, { id: 'three', at: { col: 0, row: 4 } }] })
    assert.match(r.text, /renamed the step two from "Two" to "Second"/); assert.match(r.text, /moved "Three" \(three\)/); assert.match(r.text, /chose its place/); assert.doesNotMatch(r.text, /five/, 'what was taken back is not told')
    await s.wait(200); assert.equal(await s.page.innerText('[data-node=two] .plate b'), 'Second'); assert.deepEqual(await at('three'), [2, 1])
    await s.page.selectOption('.inspector .pick select', ''); await s.page.waitForSelector('.journeys'); assert.equal(await s.page.locator('.journeys .sign').count(), 2)
    await s.page.click('.journeys [aria-current=page]'); await s.page.fill('.journeys .namefield', 'The main road'); await s.page.keyboard.press('Enter'); await s.wait(300); assert.equal(await s.page.innerText('.journeys [aria-current=page] b'), 'The main road')
    r = await s.call('update', { updates: [] }); assert.match(r.text, /a new journey, journey-2\. Give it a name/); assert.match(r.text, /named the journey journey-1 "The main road"/); assert.equal(s.heard.length, 0, 'starts no work')
    await s.page.keyboard.press('Control+z'); await s.page.keyboard.press('Control+z'); await s.wait(300); assert.equal(await s.page.locator('.journeys').count(), 0)
    assert.match((await s.call('update', { updates: [] })).text, /took this change back/)
  },
  /** Finding a step, all journeys at once, the choices, and the shelf. */
  async around(s) {
    const pic = c => `<svg viewBox="0 0 138 100"><path d="M10 100V40L69 8L128 40V100Z" fill="${c}"/></svg>`
    const road = (p, n, c) => ({ nodes: Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, title: `${p} step ${i + 1}`, journey: p, track: p, state: i < 2 ? 'done' : 'planned', ...(i % 2 ? { picture: pic(c) } : {}), at: { col: i, row: i % 3 === 1 ? 1 : 0 } })), edges: Array.from({ length: n - 1 }, (_, i) => ({ from: `${p}${i}`, to: `${p}${i + 1}` })) })
    const [a, b, c] = [road('bread', 6, '#b5651d'), road('shop', 5, '#2f6f8f'), road('web', 4, '#7a4b8c')], tab = () => s.page.locator('.views [aria-selected=true]').first().innerText(), key = k => s.page.keyboard.press(k)
    const r = await s.call('board', { title: 'Bakery', journeys: [{ id: 'bread', title: 'Bake good bread' }, { id: 'shop', title: 'Open the shop' }, { id: 'web', title: 'Sell online' }], tracks: [{ id: 'bread', title: 'Bread', color: '#c8702a' }, { id: 'shop', title: 'Shop', color: '#2f6f8f' }, { id: 'web', title: 'Web', color: '#7a4b8c' }], nodes: [...a.nodes, ...b.nodes, ...c.nodes, { id: 'oven', title: 'Gas oven', type: 'decision', journey: 'bread', state: 'done', at: { col: 6, row: 0 }, text: 'It heats in ten minutes and needs no chimney.', rejected: [{ title: 'Wood oven', why: 'Two hours to heat.' }] }], edges: [...a.edges, ...b.edges, ...c.edges, { from: 'bread5', to: 'oven' }], notes: [{ on: 'oven', kind: 'why', text: 'The first batch must be ready at six.' }] })
    assert.doesNotMatch(r.text, /To fix/, r.text)
    await s.call('ask', { question: 'Which flour do we buy?', options: ['Rye', 'Wheat'], node: 'bread2' }); await s.wait(400); await s.pressSealed('Rye'); await s.wait(300)
    await key('3'); await s.wait(500); assert.equal(await tab(), 'Atlas'); assert.equal(await s.page.locator('.land-card').count(), 3); await s.shot('around-atlas')
    await s.page.locator('.land-card').nth(2).click(); await s.wait(500); assert.deepEqual([await tab(), await s.page.innerText('.journeys [aria-current=page] b')], ['Overview', 'Sell online'])
    await key('Control+f'); await s.page.keyboard.type('shop 3'); assert.equal(await s.page.locator('.finder li').count(), 1); await key('Control+a'); await s.page.keyboard.type('step'); await key('ArrowDown'); await s.wait(100); await s.shot('around-find')
    await key('Control+a'); await s.page.keyboard.type('shop 3'); await key('Enter'); await s.wait(700)
    assert.deepEqual([await s.page.innerText('.inspector h2'), await s.page.innerText('.journeys [aria-current=page] b')], ['shop step 3', 'Open the shop'])
    await s.page.click('.views button:has-text("Decisions")'); await s.wait(300); await s.shot('around-decisions')
    const words = await s.page.innerText('.choices'); for (const w of ['Which flour do we buy?', 'Rye', 'Wheat', 'Gas oven', 'The first batch', 'Two hours to heat']) assert.ok(words.includes(w), w)
    await s.page.click('.choices article:has-text("Gas oven") .textbutton'); await s.wait(600); assert.equal(await s.page.innerText('.inspector h2'), 'Gas oven')
    await s.page.click('.titlebar .skybutton'); await s.wait(200); assert.doesNotMatch(await s.page.locator('.ticket').first().innerText(), /needs you/, 'they have answered'); await key('Escape')
    // The shelf: another board, renamed, put away, taken out, and deleted.
    await s.post('/v1/open', { session: 's2', title: 'Old plan', fresh: true }); await s.post('/v1/call', { session: 's2', tool: 'board', input: small }); await s.wait(300)
    const row = t => s.page.locator(`.ticketrow:has-text("${t}")`), press = async (t, l) => { await row(t).hover(); await row(t).locator(`[aria-label^="${l}"]`).click(); await s.wait(250) }
    await s.page.click('.titlebar .skybutton'); await s.wait(400)
    assert.equal(await row('Small plan').locator('[aria-label^=Delete]').count(), 0, 'a board in use cannot be deleted')
    await s.post('/v1/events', { session: 's2', events: [{ kind: 'ended' }] }); await s.wait(200)
    await press('Small plan', 'Rename'); await s.page.fill('.shelf .namefield', 'Tiny plan'); await key('Enter'); await s.wait(300); assert.equal(await row('Tiny plan').count(), 1); await row('Tiny plan').hover(); await s.shot('around-shelf')
    await press('Tiny plan', 'Put away'); assert.equal(await row('Tiny plan').count(), 0); assert.equal(await s.page.innerText('.boardname'), 'Bakery', 'on to the next board')
    await s.page.click('.shelf [aria-expanded]'); await press('Tiny plan', 'Put back'); assert.equal(await s.page.locator('.shelf [aria-expanded]').count(), 0)
    await press('Tiny plan', 'Delete'); await s.shot('around-delete'); await s.page.click('.asking .button.main'); await s.wait(400); assert.equal(await row('Tiny plan').count(), 0)
    const left = readdirSync(path.join(s.home, 'boards')); assert.equal(left.length, 1, left.join()); assert.match(left[0], /new-board|bakery/)
    // In a narrow window the extra pages fold into one button.
    await key('Escape'); await s.call('window', { asked: true, size: { width: 760, height: 800 } }); await s.wait(500); await s.page.click('.moretab'); await s.wait(100); await s.shot('around-more'); await s.page.click('.menuitem:has-text("Decisions")'); await s.wait(200); assert.equal(await tab(), 'Decisions')
  },
  /** What a step produced: pictures, before and after, files. And looks to use again. */
  async results(s) {
    const at = n => path.join(s.home, n), key = k => s.page.keyboard.press(k)
    await s.call('board', { ...small, story: [{ title: 'It works', say: 'Look at this.', node: 'one' }, { title: 'And next', node: 'two' }] }); await s.wait(400)
    await s.page.screenshot({ path: at('before.png') }); await s.call('board', { look: { palette: { surface: '#FFF6E0' }, backdrop: [{ kind: 'sky', colors: ['#F3C98B', '#F9E8C8'] }, { kind: 'hills', color: '#C98B5E', height: 0.3, seed: 3 }], name: 'Desert noon' } }); await s.wait(400)
    await s.page.screenshot({ path: at('after.png') }); await s.page.screenshot({ path: at('phone.jpg'), type: 'jpeg', clip: { x: 0, y: 0, width: 300, height: 600 } })
    let r = await s.call('update', { updates: [{ node: 'one', state: 'done', results: [{ title: 'New colours', before: at('before.png'), after: at('after.png') }, { title: 'On a phone', picture: at('phone.jpg') }, { title: 'The report', file: at('link.json') }, { title: 'The page', file: at('before.png') }] }] })
    assert.match(r.text, /Noted/, r.text)
    r = await s.call('update', { updates: [{ node: 'one', results: [{ title: 'Bad', picture: at('link.json') }, { title: 'Far', picture: '\\\\server\\share\\a.png' }, { title: 'Far too', file: '//server/share/a.txt' }, { title: 'Half', before: at('before.png') }] }] })
    assert.match(r.text, /not a PNG or JPEG/); assert.match(r.text, /not a full path/); assert.match(r.text, /There is no file "\/\/server/); assert.match(r.text, /Give a `picture`/)
    const dir = path.join(s.home, 'results', readdirSync(path.join(s.home, 'results'))[0]); assert.equal(readdirSync(dir).length, 3, 'three pictures copied')
    await s.wait(300); await s.page.click('[data-node=one] .nodebutton'); await s.wait(500)
    assert.equal(await s.page.locator('.shots li').count(), 2); assert.equal(await s.page.locator('.shots img').evaluateAll(all => all.every(i => i.naturalWidth > 0)), true, 'pictures load'); await s.shot('results-card')
    await s.page.locator('.shots button').first().click(); await s.page.waitForSelector('.compare'); await s.wait(400); await s.shot('results-compare')
    const box = await s.page.locator('.compare').boundingBox(); await s.page.mouse.click(box.x + box.width * 0.2, box.y + 90); assert.match(await s.page.locator('.compare').getAttribute('style'), /--at: ?(19|2[01])%/)
    await s.page.locator('.lightbox [aria-label=Close]').focus(); await key('ArrowRight'); await s.wait(200); assert.match(await s.page.innerText('.lightbox figcaption'), /On a phone[^]*2 of 2/); await s.shot('results-phone')
    await key('Escape'); assert.equal(await s.page.locator('.lightbox').count(), 0); assert.equal(await s.page.locator('.inspector').count(), 1, 'only the picture closes')
    await s.page.click('.fileline >> nth=-1')
    await key('2'); await s.wait(400); await s.page.click('.caption .button:has-text("See 2 results")'); await s.page.waitForSelector('.lightbox'); await key('Escape'); await key('1')
    // Taken away, a picture's copy goes too; it can be sent with the plan as well.
    await s.call('board', { nodes: [{ id: 'one', results: [{ id: 'new-colours', remove: true }] }] }); assert.equal(readdirSync(dir).length, 1)
    // The look is kept, and given to another board.
    await s.page.click('[aria-label="This board"]'); await s.page.click('.menuitem:has-text("Save this look")'); await s.page.fill('.menucard .namefield', 'Desert'); await key('Enter'); await s.wait(300); assert.match(await s.page.innerText('.toast'), /Look saved/)
    const o = await s.post('/v1/open', { session: 's2', title: 'Second', fresh: true }); assert.deepEqual(o.looks, ['Desert'])
    r = await s.post('/v1/call', { session: 's2', tool: 'board', input: { ...small, look: { use: 'nothing like it' } } }); assert.match(r.text, /There are: "Desert"/)
    const sky = () => s.page.locator('.app').evaluate(e => getComputedStyle(e).getPropertyValue('--surface').trim()); assert.equal(await sky(), '#FFFFFF')
    await s.wait(300); await s.page.click('[aria-label="This board"]'); await s.wait(150); await s.shot('results-menu'); await s.page.click('.menurow .menuitem:has-text("Desert")'); await s.wait(300); assert.equal(await sky(), '#FFF6E0')
    r = await s.post('/v1/call', { session: 's2', tool: 'update', input: { updates: [] } }); assert.match(r.text, /saved look "Desert"/)
    await key('Control+z'); await s.wait(300); assert.equal(await sky(), '#FFFFFF', 'taken back')
    r = await s.post('/v1/call', { session: 's2', tool: 'board', input: { look: { use: 'desert', corner: 3 } } }); await s.wait(300); assert.equal(await sky(), '#FFF6E0'); assert.equal(await s.page.locator('.app').evaluate(e => e.style.getPropertyValue('--corner')), '3px')
    await s.page.click('[aria-label="This board"]'); await s.page.click('[aria-label="Delete: Desert"]'); await s.wait(200); assert.equal(await s.page.locator('.menurow').count(), 0)
  },
  /** The board saved as a picture, as paper and as a page for others. */
  async share(s) {
    const pic = path.join(s.home, 'x.png'), saved = async as => { await s.page.click('[aria-label="This board"]'); await s.page.click(`.menuitem:has-text("${as}")`); await s.until(async () => /Saved/.test(await s.page.locator('.toast').innerText().catch(() => '')), `${as} saved`); await s.wait(100) }
    await s.call('board', { title: 'Shed: "one/two"', goal: 'A shed that stands.', nodes: [...['Ask', 'Draw', 'Build', 'Paint'].map((title, i) => ({ id: title.toLowerCase(), title, text: `We ${title.toLowerCase()}.`, at: { col: i, row: i % 2 }, state: i ? 'planned' : 'done' }))], edges: [['ask', 'draw'], ['draw', 'build'], ['build', 'paint']].map(([from, to]) => ({ from, to })),
      story: [{ title: 'Why a shed', say: 'The garden needs one.' }, { title: 'Drawn by hand', say: 'Come and look inside.', node: 'draw', scene: 'hand' }, { title: 'Then the paint', node: 'paint' }], notes: [{ on: 'paint', kind: 'tip', text: 'Two thin coats.' }] })
    await s.call('scene', { node: 'draw', scene: { id: 'hand', kind: 'handmade', title: 'By hand', html: '<h1 id="h">Not yet</h1><script>document.getElementById("h").textContent="Drawn inside"</script>' } })
    await s.page.screenshot({ path: pic }); await s.call('update', { updates: [{ node: 'ask', now: 'secret-now', results: [{ title: 'A picture', picture: pic }, { title: 'A file', file: pic }] }] })
    await s.page.click('[data-node=ask] .nodebutton'); await s.page.fill('.inspector textarea', 'secret-comment'); await s.page.keyboard.press('Enter'); await s.wait(200); await s.page.keyboard.press('Escape'); await s.page.keyboard.press('Escape')
    await s.page.click('[aria-label="This board"]'); await s.wait(150); await s.shot('share-menu'); await s.page.keyboard.press('Escape'); await s.page.mouse.click(600, 560)
    await saved('Picture of this journey'); const name = 'Shed one two', png = readFileSync(path.join(s.home, `${name}.png`)); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2880, 1800]); writeFileSync('e2e/out/share-png.png', png)
    await s.page.click('.toast .textbutton'); await saved('Presentation, as a PDF'); const pdf = readFileSync(path.join(s.home, `${name}.pdf`)); writeFileSync('e2e/out/share.pdf', pdf)
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-'); assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length, 4, 'a title and three stops')
    await s.page.click('.toast .textbutton'); await saved('Web page to share'); const html = path.join(s.home, `${name}.html`), text = readFileSync(html, 'utf8'); writeFileSync('e2e/out/share.html', text)
    for (const w of ['secret', 's1"', s.home, 'diorama://', path.basename(s.home)]) assert.ok(!text.split('id="board">')[1].split('</script>')[0].includes(w), `the page does not tell: ${w}`)
    // Opened by itself, as someone else would: no app, no network.
    await s.app.evaluate(({ BrowserWindow, session }, url) => { const o = new BrowserWindow({ x: -6000, y: 0, width: 1300, height: 820, webPreferences: { sandbox: true, session: session.fromPartition('elsewhere'), backgroundThrottling: false } }); void o.loadURL(url) }, pathToFileURL(html).toString())
    const page = await s.until(() => s.app.windows().find(w => w.url().startsWith('file:')), 'the page'), wrong = []; page.on('pageerror', e => wrong.push(String(e))); page.on('console', m => { if (m.type() === 'error') wrong.push(m.text()) }); page.setDefaultTimeout(5000); await page.reload(); await page.waitForSelector('.nodebutton'); await page.waitForTimeout(500)
    assert.equal(await page.locator('.node').count(), 4); assert.equal(await page.evaluate(() => document.fonts.check('16px "Hanken Grotesk Variable"')), true)
    await page.screenshot({ path: 'e2e/out/share-page.png' }); await page.click('[data-node=ask] .nodebutton'); await page.waitForTimeout(400); assert.equal(await page.locator('.inspector textarea, .fileline, [aria-label="This board"], [aria-label=Boards]').count(), 0); assert.ok(await page.locator('.shots img').evaluate(i => i.naturalWidth > 0))
    await page.keyboard.press('Escape'); await page.keyboard.press('2'); await page.keyboard.press('ArrowRight'); await page.waitForSelector('.sealed[data-ready=true]'); await page.waitForTimeout(500); await page.screenshot({ path: 'e2e/out/share-scene.png' })
    assert.equal(await page.frames().find(f => f !== page.mainFrame()).evaluate(() => document.getElementById('h').textContent), 'Drawn inside'); assert.deepEqual(wrong, [])
  },
  /** Read aloud and soft sounds. Nothing is really heard: the voice and the speaker are stand-ins. */
  async sound(s) {
    await s.page.evaluate(() => {
      window.said = []; window.rung = []; window.voicesHere = speechSynthesis.getVoices().map(v => [v.lang, v.localService])
      const v = lang => ({ lang, localService: true, name: lang }); SpeechSynthesis.prototype.getVoices = () => [{ ...v('en-US'), localService: false, name: 'far away' }, v('en-GB'), v('pt-BR')]
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t } }
      SpeechSynthesis.prototype.speak = u => { window.said.push([u.lang, u.text]); window.end = u.onend }; SpeechSynthesis.prototype.cancel = () => {}
      window.AudioContext = class { constructor() { const o = new OfflineAudioContext(1, 88200, 44100); window.rung.push(o); return o } }
    })
    await s.call('board', { ...small, nodes: [...small.nodes, { id: 'three', title: 'Third', type: 'milestone' }], story: [{ title: 'What we do', say: 'This is the plan for the shed.' }, { title: 'A pintura', say: 'O que não pode faltar é a tinta da parede.', node: 'two' }, { title: 'End', node: 'three' }] })
    await s.page.keyboard.press('2'); await s.wait(500); const said = () => s.page.evaluate(() => window.said); assert.deepEqual(await said(), [], 'quiet unless asked')
    await s.page.click('.strip [aria-label="Read aloud"]'); await s.until(async () => (await said()).length === 1, 'reading'); assert.deepEqual((await said())[0], ['en-GB', 'What we do. This is the plan for the shed.'], 'a voice of this computer')
    await s.shot('sound-strip'); await s.page.click('.strip [aria-label=Play]'); await s.wait(700); assert.equal((await said()).length, 1, 'waits for the voice')
    await s.page.evaluate(() => window.end()); await s.until(async () => (await said()).length === 2, 'on to the next'); assert.equal((await said())[1][0], 'pt-BR', 'in its own language')
    await s.page.keyboard.press('1'); await s.page.click('[aria-label="This board"]'); await s.page.click('.menuitem:has-text("Soft sounds")'); await s.wait(200)
    const peak = await s.page.evaluate(async () => Math.max(...(await window.rung[0].startRendering()).getChannelData(0).map(Math.abs))); assert.ok(peak > 0.02 && peak < 0.25, `a soft sound: ${peak}`)
    assert.equal(await s.page.locator('.menuitem[aria-checked=true]').count(), 2); assert.deepEqual(JSON.parse(readFileSync(path.join(s.home, 'settings.json'), 'utf8')), { voice: true, sounds: true }, 'kept for next time')
    assert.equal((await said()).length, 2)
    await s.page.evaluate(() => { const far = SpeechSynthesis.prototype.getVoices().slice(0, 1); SpeechSynthesis.prototype.getVoices = () => far })
    await s.page.keyboard.press('Escape'); await s.page.mouse.click(700, 560); await s.page.keyboard.press('2'); await s.until(async () => /no voice for this language/.test(await s.page.locator('.toast').innerText().catch(() => '')), 'silence is explained'); assert.equal((await said()).length, 2, 'and nothing is sent away')
  },
  async loops(s) {
    const text = q => s.page.locator(q).first().innerText(), look = { tracks: [{ id: 'a', title: 'Bread', color: '#C93A5E' }] }
    const nodes = [{ id: 'pick', title: 'Pick a recipe', state: 'done', track: 'a' }, ...[['bake', 'Bake a batch'], ['taste', 'Let ten people taste'], ['adjust', 'Change the recipe']].map(([id, title]) => ({ id, title, track: 'a' })), { id: 'open', title: 'Open the shop', type: 'milestone', track: 'a', due: '2031-03-15' }]
    const edges = [{ from: 'pick', to: 'bake' }, { from: 'bake', to: 'taste' }, { from: 'taste', to: 'adjust' }, { from: 'adjust', to: 'bake' }, { from: 'taste', to: 'open' }]
    // Without a loop the circle is found, and the answer says how to draw it.
    let r = await s.call('board', { title: 'A bread people come back for', ...look, nodes, edges })
    assert.match(r.text, /bake, taste, adjust: These steps lead back to each other/)
    r = await s.call('board', { loops: [{ id: 'try', title: 'Bake and taste', steps: ['bake', 'taste', 'adjust'], until: 'nine of ten like it' }], story: [{ title: 'A bread worth the walk', say: 'What we want.' }, { title: 'Round after round', loop: 'try', say: 'Each batch is a little better than the last.' }] })
    assert.doesNotMatch(r.text, /To fix/, r.text)
    await s.page.waitForSelector('.loopring'); assert.equal(await s.page.locator('.world .lines g').count(), 2, 'only the ways in and out are lines')
    const up = (...updates) => s.call('update', { updates }), done = (id, next) => up({ node: id, state: 'done' }, ...(next ? [{ node: next, state: 'working' }] : []))
    await up({ node: 'bake', state: 'working' }); await done('bake', 'taste'); await done('taste', 'adjust')
    r = await s.call('update', { updates: [{ node: 'adjust', state: 'done' }], rounds: [{ loop: 'try', score: '5 of 10', ok: false, result: 'Half found it too dry.', why: 'More water, less salt.' }] }); assert.equal(r.text, 'Noted.')
    await s.until(async () => (await text('.ringnumber')) === '2', 'the second round'); assert.equal(await text('[data-node=bake] small'), 'Planned')
    await up({ node: 'bake', state: 'working', now: 'Batch two is rising' }); await done('bake', 'taste'); await done('taste', 'adjust'); await done('adjust')
    // Beginning again without a word is a new round all the same, and Claude is asked about the last.
    r = await up({ node: 'bake', state: 'working' }); assert.match(r.text, /Round 3 has begun. Say how the last one went/)
    await s.call('update', { rounds: [{ loop: 'try', round: 2, score: '7 of 10', ok: false, result: 'Better, but the crust is soft.' }] }); await done('bake', 'taste')
    await s.until(async () => (await text('.ringnumber')) === '3' && (await s.page.locator('.ringtags > span').count()) === 2, 'two rounds remembered')
    assert.match(await text('.count'), /1 of 3 done/, 'a loop is one thing to do'); await s.wait(900); await s.shot('loops-map')
    // The panel.
    await s.page.click('.ringwords'); await s.wait(700); assert.match(await text('.looppanel'), /5 of 10[\s\S]*Why another: More water/); await s.shot('loops-panel')
    await s.listen(); await s.page.click('text=Stop after this round'); r = await up({ node: 'taste', state: 'working', progress: 0.5 }); assert.match(r.text, /on the loop "Bake and taste" \(loop try\): Stop after this round/)
    await s.page.keyboard.press('Escape'); await s.page.waitForSelector('.looppanel', { state: 'detached' })
    // The presentation tells the loop as a whole.
    await s.page.keyboard.press('2'); await s.page.keyboard.press('ArrowRight'); await s.wait(1300); assert.match(await text('.caption'), /Round 1\s*5 of 10/); await s.shot('loops-stop')
    // The goal is met: the way out opens, and what was not needed is left out.
    await s.page.keyboard.press('1'); await s.call('update', { updates: [{ node: 'taste', state: 'done' }], rounds: [{ loop: 'try', score: '9 of 10', done: true }] })
    await s.until(async () => /Done in 3 rounds/.test(await text('.ringgoal')), 'done'); assert.equal(await text('[data-node=adjust] small'), 'Skipped'); assert.match(await text('.count'), /2 of 3 done/); await s.wait(700); await s.shot('loops-done')
    // The whole ring moves under the hand, and comes back.
    await s.page.click('text=Arrange'); const at = async id => { const b = await s.page.locator(`[data-node=${id}] .plate`).boundingBox(); return [b.x, b.y] }, was = [await at('bake'), await at('taste')], b = await s.page.locator('[data-node=bake] .plate').boundingBox()
    await s.page.mouse.move(b.x + 40, b.y + 12); await s.page.mouse.down(); await s.page.mouse.move(b.x + 60, b.y + 60, { steps: 3 }); await s.page.mouse.move(b.x + 40, b.y + 190, { steps: 5 }); await s.page.mouse.up(); await s.wait(400)
    const is = [await at('bake'), await at('taste')]; assert.ok(is[0][1] - was[0][1] > 60 && near(is[0][1] - was[0][1], is[1][1] - was[1][1]), `the ring moved as one: ${was} to ${is}`)
    r = await s.call('board', { loops: [{ id: 'try', at: { col: 9, row: 9 } }] }); await s.wait(200); assert.ok(near((await at('bake'))[1], is[0][1]), 'and stays where the person put it')
    await s.page.keyboard.press('Control+z'); await s.wait(300); await s.page.keyboard.press('Escape')
    // Schedules, and the calendar that comes with them.
    const day = n => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(9, 0, 0, 0); return d.getTime() }
    r = await s.call('board', { nodes: [{ id: 'ovens', title: 'Check the ovens', track: 'a' }], loops: [{ id: 'morning', title: 'Oven check', steps: ['ovens'], every: 'Every morning', gap: '1d', next: day(0) - 3_600_000 * 24 }] }); assert.doesNotMatch(r.text, /To fix/, r.text)
    await s.until(async () => /No news since yesterday/.test(await text('.ringnext')), 'a run nobody told us of'); assert.match(await text('.progress'), /1 keeps running/)
    await s.call('update', { rounds: [{ loop: 'morning', score: 'Fine', result: 'All three in range.' }] }); await s.until(async () => /^Next: /.test(await text('.ringnext')), 'the next run'); await s.wait(700); await s.shot('loops-week')
    await s.page.click('[role=tab]:has-text("Calendar")'); await s.wait(300); assert.ok(await s.page.locator('.days button').count() > 2, 'runs on the days'); await s.shot('loops-calendar')
    // Going back through it, round by round.
    await s.page.keyboard.press('1'); await s.page.click('text=Replay'); await s.until(async () => /Round 1 is over: 5 of 10/.test(await s.page.locator('.replay').innerText()), 'the round in the replay'); assert.equal(await text('.ringnumber'), '2')
    await s.call('board', { views: ['timeline'] }); await s.page.keyboard.press('Escape'); await s.page.keyboard.press('3'); await s.wait(300); assert.ok(await s.page.locator('.lane i.before').count() >= 6, 'every round has its bar')
  },
  async sealed(s) {
    await s.call('board', small)
    const html = `<p>x</p><script>(async()=>{const out=[];
      try{await fetch('${s.base}/v1/hello');out.push('NET')}catch{out.push('net-blocked')}
      try{await fetch('diorama://app/index.html');out.push('APP')}catch{out.push('app-blocked')}
      try{parent.document.title;out.push('PARENT')}catch{out.push('parent-blocked')}
      try{localStorage.length;out.push('STORE')}catch{out.push('store-blocked')}
      out.push(typeof window.diorama+typeof require);
      const i=new Image();i.src='https://example.com/x.png';await new Promise(r=>{i.onload=()=>{out.push('IMG');r()};i.onerror=()=>{out.push('img-blocked');r()}});
      throw new Error(out.join(' '))})()</script>`
    const r = await s.call('scene', { node: 'one', scene: { id: 'spy', kind: 'handmade', title: 'Spy', html } })
    assert.match(r.text, /net-blocked app-blocked parent-blocked store-blocked undefinedundefined img-blocked/)
    for (const [headers, why] of [[{}, 'no token'], [{ ...s.headers, origin: 'https://evil.example' }, 'a web page']]) assert.equal((await fetch(`${s.base}/v1/hello`, { headers })).status, 403, why)
  },
  async talking(s) {
    await s.call('board', small); await s.listen(); await s.events({ kind: 'busy', on: true })
    await s.page.click('[data-node="one"] .nodebutton'); await s.wait(500)
    // A comment waits for the next pause: here, the agent's next report.
    await s.page.fill('.inspector textarea', 'Use the blue one'); await s.page.keyboard.press('Enter'); await s.page.waitForSelector('.inspector .said li'); await s.shot('live-comment')
    assert.equal(s.heard.length, 0, 'not sent while the agent works')
    let r = await s.call('update', { updates: [{ node: 'one', state: 'working', now: 'Mixing paint', progress: 0.4 }] })
    assert.match(r.text, /Comment on "First step".*Use the blue one/s)
    const id = /\[(f-?[\w-]+)\]/.exec(r.text)[1]
    r = await s.call('update', { updates: [], feedback: [{ id, reply: 'Blue it is' }] })
    assert.doesNotMatch(r.text, /Use the blue one/, 'said once')
    await s.page.waitForSelector('.said .answer:has-text("Blue it is")')
    // The end of a turn is a pause too.
    await s.page.fill('.inspector textarea', 'And bigger')
    await s.page.click('.inspector .say .button'); await s.wait(150)
    await s.events({ kind: 'busy', on: false })
    await s.until(() => s.heard.find(m => /And bigger/.test(m.text)), 'the comment at the end of the turn')
    // An approval is answered in the card the agent cannot reach, whatever its stylesheet says.
    await s.call('window', { asked: true, css: '*{display:none!important}' }); await s.wait(100)
    await s.call('window', { asked: true, reset: true })
    await s.call('ask', { kind: 'approval', question: 'Shall I start?' })
    await s.wait(500); await s.shot('live-approval')
    await s.pressSealed('Approve and start')
    const m = await s.until(() => s.heard.find(x => /Shall I start/.test(x.text)), 'the approval')
    assert.equal(m.now, true)
    // A worker reports its own step and nothing more.
    assert.equal((await s.call('window', { mini: true }, 'a1')).isError, true)
    assert.equal((await s.call('ask', { question: 'Me?' }, 'a1')).isError, true)
    await s.events({ kind: 'agent.start', id: 'a1', name: 'Painter', node: 'two' })
    await s.page.waitForSelector('[data-node="two"][data-state="working"] .nodebutton')
    await s.events({ kind: 'agent.end', id: 'a1', ok: true }); await s.wait(200)
    assert.equal(await s.page.getAttribute('[data-node="two"]', 'data-state'), 'working', 'an agent that ends does not finish its step')
  },
  async window(s) {
    await s.call('board', small); await s.wait(1300)
    await s.call('window', { asked: true, size: { width: 900, height: 700 }, onTop: true, opacity: 0.9, place: 'center' })
    let b = await s.bounds(); assert.ok(near(b.width, 900) && near(b.height, 700) && b.top, JSON.stringify(b)); assert.ok(Math.abs(b.opacity - 0.9) < 0.02)
    await s.call('window', { asked: true, css: '.progress{outline:7px solid red}', panels: [{ title: 'Prices', html: '<b>12</b>', side: 'right' }] })
    await s.page.waitForSelector('.agentpanel'); await s.wait(400); await s.shot('live-panel')
    assert.equal(await s.page.evaluate(() => getComputedStyle(document.querySelector('.progress')).outlineStyle), 'solid')
    // Sent as the system sends it: this shortcut is heard before the page, so no stylesheet can take it away.
    await s.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.isVisible()).webContents.sendInputEvent({ type: 'keyDown', keyCode: 'R', modifiers: ['control', 'shift'] })); await s.wait(300)
    assert.equal(await s.page.locator('.agentpanel').count(), 0, 'reset clears panels')
    b = await s.bounds(); assert.equal(b.top, false); assert.ok(b.opacity > 0.98)
    // As if the user had the window in front; the test must not take the real keyboard from anyone.
    await s.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().find(x => x.isVisible()).isFocused = () => true }); await s.page.mouse.move(300, 300); await s.wait(100)
    assert.match((await s.call('window', { size: { width: 500, height: 500 } })).text, /user is using the window/)
    await s.call('window', { asked: true, mini: true }); await s.wait(500); await s.shot('live-mini')
    b = await s.bounds(); assert.ok(b.width < 500 && b.top, 'mini is small and on top')
    await s.call('window', { asked: true, mini: false }); await s.wait(400)
    b = await s.bounds(); assert.ok(near(b.width, 900), 'and comes back as it was')
    await s.call('window', { asked: true, view: 'presentation' }); await s.page.waitForSelector('.strip')
    await s.page.click('.tools [aria-label="Hold still"]'); await s.wait(1300)
    assert.match((await s.call('window', { view: 'overview' })).text, /Hold still/)
  },
  async again(s) {
    await s.call('board', small); await s.events({ kind: 'busy', on: true }); await s.wait(900)
    await s.events({ kind: 'ended' }); await s.close()
    const t = await linked({ env: { DIORAMA_HOME: s.home } })
    try {
      const file = JSON.parse(readFileSync(path.join(s.home, 'link.json'), 'utf8')), headers = { authorization: `Bearer ${file.token}` }
      assert.equal((await (await fetch(`http://127.0.0.1:${file.port}/v1/hello?session=s1`, { headers })).json()).board, true, 'a resumed session finds its board')
      await t.page.waitForSelector('[data-node="two"] .nodebutton'); assert.equal(await t.page.locator('.breath').count(), 0)
    } finally { await t.close() }
  },
}
const which = process.argv[2]
if (which) {
  const s = await linked({ env: { DIORAMA_TEST: which, ...(which === 'back' ? { DIORAMA_AWAY: '3000' } : {}) } }), t = Date.now()
  try { await parts[which](s); if (s.errors.length) throw new Error(`the window reported: ${s.errors.join(' | ')}`); console.log(`pass ${which} ${((Date.now() - t) / 1000).toFixed(1)}s`) }
  catch (e) { process.exitCode = 1; console.log(`FAIL ${which}: ${String(e.stack ?? e).slice(0, 900)}`); await s.shot(`fail-${which}`).catch(() => {}) }
  finally { await s.close().catch(() => {}) }
} else {
  // Eight windows at a time: more would make the computer too busy for the tests to see what is short.
  const left = Object.keys(parts), next = async () => { for (let k; (k = left.pop());) await new Promise(done => spawn(process.execPath, ['e2e/live.mjs', k], { stdio: 'inherit' }).on('exit', c => { if (c) process.exitCode = 1; done() })) }
  await Promise.all(Array.from({ length: 8 }, next))
}
