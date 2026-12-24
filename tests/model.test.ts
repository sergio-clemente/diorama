import { describe, expect, it } from 'vitest'
import { applyBoard, applyEvent, applyScene, applyUpdate, newBoard, progressOf, readScene, wordsFor } from '../src/shared/model'
import { pagesOf, stateOf, walk } from '../src/shared/journeys'
import { COL, layoutNodes, overlaps, route, rowOf, scale, thread, way } from '../src/shared/layout'
import { contrast } from '../src/shared/color'

const base = () => applyBoard(newBoard('Trip', 1, 'trip'), {
  tracks: [{ id: 'a', title: 'A', color: '#37C2B1' }, { id: 'b', title: 'B', color: '#FFC457' }],
  nodes: [{ id: 'one', title: 'One', track: 'a' }, { id: 'two', title: 'Two', track: 'a' }, { id: 'three', title: 'Three', track: 'b' }],
  edges: [{ from: 'one', to: 'two' }, { from: 'one', to: 'three' }],
}, 1).board

describe('board', () => {
  it('merges by id and keeps what a change leaves out', () => {
    const { board } = applyBoard(base(), { nodes: [{ id: 'two', text: 'More' }] }, 2)
    expect(board.nodes.find(n => n.id === 'two')).toMatchObject({ title: 'Two', text: 'More', track: 'a' })
    expect(board.nodes).toHaveLength(3)
  })
  it('removes a node and the lines that touched it', () => {
    const { board } = applyBoard(base(), { nodes: [{ id: 'two', remove: true }] }, 2)
    expect(board.edges.map(e => e.to)).toEqual(['three'])
  })
  it('says which line has a missing end instead of drawing it', () => {
    const { board, issues } = applyBoard(base(), { edges: [{ from: 'one', to: 'nowhere' }] }, 2)
    expect(board.edges).toHaveLength(2)
    expect(issues.some(i => i.where.includes('nowhere'))).toBe(true)
  })
  it('keeps a drawing only when it is one, and gives it the namespace it needs', () => {
    const { board, issues } = applyBoard(base(), { nodes: [{ id: 'one', picture: '<svg viewBox="0 0 1 1"></svg>' }, { id: 'two', picture: 'https://example.com/a.png' }], look: { node: 'note', edge: 'thread', ground: { svg: '<svg viewBox="0 0 1 1"></svg>', at: { col: 0, row: 0 }, size: { cols: 2, rows: 1 } } } }, 2)
    expect(board.nodes[0]!.picture).toContain('xmlns=')
    expect(board.nodes[1]!.picture).toBeUndefined()
    expect(issues.filter(i => i.level === 'fix').map(i => i.where)).toEqual(['two'])
    expect(board.look.ground).toMatchObject({ size: { cols: 2, rows: 1 } })
    expect(applyBoard(board, { look: { ground: null }, nodes: [{ id: 'one', picture: null }] }, 3).board).toMatchObject({ look: { edge: 'thread' } })
    expect(applyBoard(board, { look: { ground: null } }, 3).board.look.ground).toBeUndefined()
  })
  it('marks time in round numbers', () => {
    expect(scale(11, 26, true)).toEqual([12, 14, 16, 18, 20, 22, 24, 26])
    expect(scale(0, 6)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(scale(3, 47)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45])
    expect(scale(0, 90000).length).toBeLessThan(11)
  })
  it('draws lines clear of every title and drawing, also past other steps, backwards and straight down', () => {
    for (const picture of [true, false]) for (const kind of ['trail', 'curve', 'rails'] as const) {
      const row = rowOf({ nodes: [{ picture: picture ? '<svg/>' : undefined }], look: {} })
      const sites = Array.from({ length: 12 }, (_, i) => ({ x: (i % 4) * COL, y: Math.floor(i / 4) * row, picture, lines: 2 }))
      const bad: string[] = []
      sites.forEach((a, i) => sites.forEach((b, j) => { if (i !== j && way(a, b, sites.filter(s => s !== a && s !== b), kind).hits) bad.push(`${i}-${j}`) }))
      expect({ picture, kind, bad }).toEqual({ picture, kind, bad: [] })
    }
  })
  it('drops a thread between columns, never across a card', () => {
    const d = thread({ x: 0, y: 0 }, { x: 244, y: 176 })
    const p = d.match(/-?[\d.]+/g)!.map(Number), at = (t: number, i: number) => (1 - t) ** 3 * p[i]! + 3 * t * (1 - t) ** 2 * p[i + 2]! + 3 * t * t * (1 - t) * p[i + 4]! + t ** 3 * p[i + 6]!
    for (let t = 0; t <= 1; t += 0.02) if (at(t, 0) < 70) expect(at(t, 1)).toBeLessThan(-20)
  })
  it('flags unreadable colours', () => {
    const { issues } = applyBoard(base(), { look: { palette: { surface: '#FFFFFF', ink: '#DDDDDD' } } }, 2)
    expect(issues.some(i => i.where === 'look.palette.ink' && i.level === 'fix')).toBe(true)
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21)
  })
  it('places nodes without overlaps, even with a loop in the lines', () => {
    const { board } = applyBoard(base(), { nodes: [{ id: 'four', title: 'Four', track: 'a' }, { id: 'five', title: 'Five', track: 'a' }], edges: [{ from: 'one', to: 'four' }, { from: 'one', to: 'five' }, { from: 'two', to: 'one' }] }, 2)
    expect(overlaps(layoutNodes(board))).toEqual([])
  })
})

describe('updates', () => {
  it('records times, counts progress and refuses unknown nodes', () => {
    const r = applyUpdate(base(), [{ node: 'one', state: 'working', progress: 0.5 }, { node: 'zzz', state: 'done' }], 'Ana', 10)
    expect(r.board.nodes[0]).toMatchObject({ state: 'working', startedAt: 10, by: 'Ana' })
    expect(progressOf(r.board)).toBeCloseTo(0.5 / 3)
    expect(r.issues).toHaveLength(1)
    const done = applyUpdate(r.board, [{ node: 'one', state: 'done' }], 'Ana', 20).board.nodes[0]!
    expect(done).toMatchObject({ state: 'done', endedAt: 20 })
    expect(done.progress).toBeUndefined()
  })
  it('an agent that ends does not mark its step done', () => {
    let b = applyEvent(base(), { kind: 'agent.start', id: 'x', name: 'Ana', node: 'one' }, 5)
    expect(b.nodes[0]!.state).toBe('working')
    b = applyEvent(b, { kind: 'agent.end', id: 'x', ok: true }, 6)
    expect(b.nodes[0]!.state).toBe('working')
    expect(b.agents[0]!.state).toBe('finished')
  })
})

describe('scenes', () => {
  const map = (id: string, inner?: string) => ({ id, title: id, kind: 'map', parts: [{ id: 'p', title: 'P', ...(inner ? { scene: inner } : {}) }], links: [] })
  it('allows three levels and refuses a fourth or a loop', () => {
    let b = base()
    for (const s of [map('s3'), map('s2', 's3'), map('s1', 's2')]) { const r = applyScene(b, { scene: s, node: 'one' }, 1); expect(r.scene).not.toBeNull(); b = r.board }
    expect(applyScene(b, { scene: map('s0', 's1') }, 1).scene).toBeNull()
    expect(applyScene(b, { scene: map('s3', 's1') }, 1).scene).toBeNull()
  })
  it('names a step that points at nothing', () => {
    const r = readScene({ ...map('m'), steps: [{ title: 'Go', send: ['p--q'] }] })
    expect(r.issues[0]!.text).toContain('p--q')
  })
  it('refuses a scene of no known kind with the list of kinds', () => {
    expect(readScene({ id: 'x', title: 'X', kind: 'hologram' }).issues[0]!.text).toContain('sequence')
  })
})

it('a line changes lanes only in the gap between columns', () => {
  const d = route({ x: 0, y: 0 }, { x: 488, y: 176 }, [])
  const xs = [...d.matchAll(/[LMQ](-?[\d.]+)/g)].map(m => Number(m[1]))
  expect(xs.every(x => x <= 144 || x >= 344)).toBe(true)
})

it('tells the agent what the user said, and about what', () => {
  const b = base()
  expect(wordsFor(b, [{ id: 'f1', kind: 'skip', on: 'two', text: '', state: 'queued', at: 1 }])).toBe('- [f1] Please skip the step on "Two" (node two).')
})

describe('journeys', () => {
  const chain = (p: string, n: number, row = 0) => ({ nodes: Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, title: `${p} ${i}`, at: { col: i, row } })), edges: Array.from({ length: n - 1 }, (_, i) => ({ from: `${p}${i}`, to: `${p}${i + 1}` })) })
  const two = (more = {}) => { const [a, z] = [chain('a', 5), chain('z', 4, 8)]; return applyBoard(newBoard('Two', 1, 'two'), { nodes: [...a.nodes, ...z.nodes, { id: 'loose', title: 'Loose', at: { col: 0, row: 7 } }], edges: [...a.edges, ...z.edges], ...more }, 1) }
  const ids = (b: Parameters<typeof pagesOf>[0]) => pagesOf(b).map(p => p.board.nodes.map(n => n.id).join(' '))

  it('finds the journeys of a board that names none, and keeps loose steps with the nearest', () => {
    const { board, issues } = two()
    expect(ids(board)).toEqual(['a0 a1 a2 a3 a4', 'z0 z1 z2 z3 loose'])
    expect(issues.find(i => i.where === 'journeys')?.text).toMatch(/"a0" and "z0"/)
    expect(pagesOf(base())).toHaveLength(1)
    expect(pagesOf({ ...board, look: { ...board.look, ground: { svg: '', at: { col: 0, row: 0 }, size: { cols: 1, rows: 1 } } } })).toHaveLength(1)
  })
  it('names them with one step each', () => {
    const { board, issues } = applyBoard(two().board, { journeys: [{ id: 'art', title: 'Art' }, { id: 'zoo', title: 'Zoo' }], nodes: [{ id: 'a2', journey: 'art' }, { id: 'z1', journey: 'zoo' }, { id: 'loose', journey: 'zoo' }] }, 2)
    expect(pagesOf(board).map(p => p.title)).toEqual(['Art', 'Zoo'])
    expect(ids(board)).toEqual(['a0 a1 a2 a3 a4', 'z0 z1 z2 z3 loose'])
    expect(issues.filter(i => i.level === 'fix')).toEqual([])
  })
  it('gives new work a journey and leaves the old work where it was', () => {
    const c = chain('c', 3)
    const { board, issues } = applyBoard(base(), { journeys: [{ id: 'sound', title: 'Sound' }], journey: 'sound', nodes: c.nodes, edges: [...c.edges, { from: 'two', to: 'c0' }] }, 2)
    expect(ids(board)).toEqual(['one two three', 'c0 c1 c2'])
    expect(issues.map(i => i.where)).toEqual(expect.arrayContaining(['journey journey-1', 'edge two to c0']))
    const more = applyBoard(board, { nodes: [{ id: 'lost', title: 'Lost' }, { id: 'c3', title: 'C3' }], edges: [{ from: 'c2', to: 'c3' }] }, 3)
    expect(more.issues.find(i => i.where === 'lost')?.text).toMatch(/journey-1, sound/)
    expect(more.board.nodes.find(n => n.id === 'c3')!.journey).toBe('sound')
  })
  it('gives each its own presentation, and replaces only the one that is sent', () => {
    let { board } = applyBoard(two().board, { journeys: [{ id: 'art', title: 'Art' }, { id: 'zoo', title: 'Zoo' }], nodes: [{ id: 'a0', journey: 'art' }, { id: 'z0', journey: 'zoo' }, { id: 'loose', journey: 'zoo' }], story: [{ title: 'Hello' }, { title: 'A', node: 'a1' }, { title: 'Z', node: 'z1' }, { title: 'Bye' }] }, 2)
    const told = () => pagesOf(board).map(p => p.board.story.map(s => s.title))
    expect(told()).toEqual([['Hello', 'A'], ['Z', 'Bye']])
    board = applyBoard(board, { journey: 'zoo', story: [{ title: 'New start' }, { title: 'New Z', node: 'z2' }] }, 3).board
    expect(told()).toEqual([['Hello', 'A'], ['New start', 'New Z']])
    expect(new Set(board.story.map(s => s.id)).size).toBe(4)
  })
  it('removes a journey with its steps, lines and stops', () => {
    const named = applyBoard(two().board, { journeys: [{ id: 'art' }, { id: 'zoo' }], nodes: [{ id: 'a0', journey: 'art' }, { id: 'z0', journey: 'zoo' }, { id: 'loose', journey: 'art' }], story: [{ title: 'A', node: 'a1' }, { title: 'Z', node: 'z1' }] }, 2).board
    const { board } = applyBoard(named, { journeys: [{ id: 'zoo', remove: true }] }, 3)
    expect(ids(board)).toEqual(['a0 a1 a2 a3 a4 loose'])
    expect(board.edges).toHaveLength(4)
    expect(board.story.map(s => s.title)).toEqual(['A'])
  })
  it('keeps a ground under its own journey', () => {
    const land = { svg: '<svg viewBox="0 0 1 1"></svg>', at: { col: 0, row: 0 }, size: { cols: 2, rows: 1 } }
    const { board } = applyBoard(two().board, { look: { ground: land }, journeys: [{ id: 'art' }, { id: 'zoo', ground: { ...land, size: { cols: 9, rows: 9 } } }, { id: 'new' }], nodes: [{ id: 'a0', journey: 'art' }, { id: 'z0', journey: 'zoo' }, { id: 'n', title: 'N', journey: 'new' }] }, 2)
    expect(pagesOf(board).map(p => p.board.look.ground?.size.cols)).toEqual([2, 9, undefined])
  })
  it('tells one strand at a time, and a loop still ends', () => {
    const b = { ...base(), nodes: ['a', 'x', 'b', 'y', 'end'].map(id => ({ id, title: id, type: 'step' as const, state: 'planned' as const })), edges: [['a', 'b'], ['x', 'y'], ['b', 'end'], ['y', 'end']].map(([from, to]) => ({ id: from! + to!, from: from!, to: to! })) }
    expect(walk(b, (p, q) => p.localeCompare(q)).map(n => n.id)).toEqual(['a', 'b', 'x', 'y', 'end'])
    expect(walk({ ...b, edges: [...b.edges, { id: 'back', from: 'end', to: 'a' }] }, (p, q) => p.localeCompare(q))).toHaveLength(5)
  })
  it('opens boards saved before there were journeys', () => {
    const { journeys: _gone, ...old } = two().board
    expect(pagesOf(old)).toHaveLength(2)
    expect(applyUpdate(old, [{ node: 'a0', state: 'done' }], undefined, 2).board.nodes[0]!.state).toBe('done')
    expect(stateOf([{ id: 'x', title: 'X', type: 'step', state: 'done' }, { id: 'y', title: 'Y', type: 'step', state: 'waiting' }])).toBe('waiting')
  })
})
