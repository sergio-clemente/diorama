import { describe, expect, it } from 'vitest'
import { choicesOf, findSteps } from '../src/shared/decisions'
import { QUIET, doubtsOf, wordsForDoubts } from '../src/shared/doubts'
import { applyEdit } from '../src/shared/edit'
import { beatsOf, boardAt, newsSince, remembering } from '../src/shared/history'
import { pagesOf } from '../src/shared/journeys'
import { layoutNodes, looseOf, overlaps } from '../src/shared/layout'
import { applyBoard, applyEvent, applyUpdate, newBoard } from '../src/shared/model'
import type { Board } from '../src/shared/types'

const M = 60_000
const step = (b: Board, at: number, updates: Record<string, unknown>[]) => remembering(b, applyUpdate(b, updates, 'Claude', at).board, at)
const plan = (n = 5) => { const b = newBoard('Trip', 1, 'trip'); return remembering(b, applyBoard(b, { nodes: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `Step ${i}` })), edges: Array.from({ length: n - 1 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` })) }, 1000).board, 1000) }

describe('the past', () => {
  const b = step(step(step(plan(), 10 * M, [{ node: 's0', state: 'working' }]), 20 * M, [{ node: 's0', state: 'done' }, { node: 's1', state: 'working' }]), 30 * M, [{ node: 's1', state: 'waiting' }])
  const states = (t: number) => boardAt(b, t).nodes.map(n => n.state.slice(0, 2)).join(' ')
  it('shows the board as it was at any moment, each step in its place', () => {
    expect([states(5 * M), states(15 * M), states(25 * M), states(99 * M)]).toEqual(['pl pl pl pl pl', 'wo pl pl pl pl', 'do wo pl pl pl', 'do wa pl pl pl'])
    expect(boardAt(b, 500).nodes).toEqual([])
    expect(boardAt(b, 15 * M).nodes[3]!.at).toEqual(layoutNodes(b).get('s3'))
    expect(beatsOf(b).map(x => x.what.length)).toEqual([5, 1, 2, 1])
  })
  it('tells what is new since a moment, what needs the person first', () => {
    expect(newsSince(b, 15 * M).map(n => `${n.node.id} ${n.kind} ${n.node.state}`)).toEqual(['s1 state waiting', 's0 state done'])
    expect(newsSince(b, 30 * M)).toEqual([])
    expect(newsSince(step(step(b, 40 * M, [{ node: 's4', state: 'working' }]), 41 * M, [{ node: 's4', state: 'planned' }]), 35 * M)).toEqual([])
  })
  it('makes do with the times of a board from before it was written down', () => {
    const { history: _gone, ...old } = b
    expect(boardAt(old, 15 * M).nodes[0]!.state).toBe('working')
    expect(beatsOf(old).map(x => x.at / M)).toEqual([10, 20])
  })
})

describe('doubts', () => {
  const why = (b: Board, now: number) => doubtsOf(b, now).map(d => `${d.node} ${d.why}`)
  const working = step(plan(), 1 * M, [{ node: 's0', state: 'working' }])
  it('sees a step nobody works on any more', () => {
    expect(why(working, 2 * M)).toEqual([])
    expect(why(working, 1 * M + QUIET + 1)).toEqual(['s0 quiet'])
    expect(why(applyEvent(working, { kind: 'busy', on: false }, 2 * M), 2 * M)).toEqual(['s0 idle'])
    expect(why(applyEvent(working, { kind: 'ended' }, 2 * M), 2 * M)).toEqual(['s0 stopped'])
    expect(wordsForDoubts(working, doubtsOf(working, 21 * M), 21 * M)).toMatch(/"Step 0" \(s0\) says "working", with no word for 20 minutes/)
  })
  it('trusts a running agent, and asks for a check once it has ended', () => {
    const b = applyEvent(working, { kind: 'agent.start', id: 'a', name: 'Ana', node: 's0' }, 2 * M)
    expect(why(b, 90 * M)).toEqual([])
    const ended = applyEvent(b, { kind: 'agent.end', id: 'a', ok: true }, 3 * M)
    expect(why(ended, 3 * M)).toEqual(['s0 left'])
    expect(why(step(ended, 4 * M, [{ node: 's0', now: 'Checking' }]), 4 * M)).toEqual([])
  })
  it('sees finished parts and answered questions', () => {
    const parts = applyBoard(working, { nodes: [{ id: 's0', items: [{ text: 'a', done: true }] }] }, 2 * M).board
    expect(why(parts, 2 * M)).toEqual(['s0 parts'])
    const asked: Board = { ...step(plan(), 1 * M, [{ node: 's0', state: 'waiting' }]), asks: [{ id: 'q', node: 's0', kind: 'question', text: '?', options: [], answer: 'yes', at: 1 }], feedback: [{ id: 'f', kind: 'answer', on: 'q', text: 'yes', state: 'seen', at: 2 * M }] }
    expect(why(asked, 3 * M)).toEqual(['s0 answered'])
  })
})

describe('the person changes the board', () => {
  it('renames for good, and takes it back', () => {
    const r = applyEdit(plan(), { do: 'title', node: 's1', title: 'My name' }, 5)!
    const again = applyBoard(r.board, { nodes: [{ id: 's1', title: 'Agent name', text: 'New' }] }, 6)
    expect(again.board.nodes[1]).toMatchObject({ title: 'My name', text: 'New' })
    expect(again.issues.find(i => i.where === 's1')?.text).toMatch(/chose its name/)
    expect(r.undo(again.board).nodes[1]!.title).toBe('Step 1')
    expect(applyEdit(plan(), { do: 'title', node: 's1', title: '  ' }, 5)).toBeNull()
  })
  it('moves a step and keeps every other where it was', () => {
    const b = plan(), before = layoutNodes(b), r = applyEdit(b, { do: 'place', node: 's2', at: { col: 2, row: 2 } }, 5)!
    const after = layoutNodes(applyBoard(r.board, { nodes: [{ id: 's2', at: { col: 0, row: 5 } }] }, 6).board)
    expect(after.get('s2')).toEqual({ col: 2, row: 2 })
    for (const id of ['s0', 's1', 's3', 's4']) expect(after.get(id)).toEqual(before.get(id))
    expect(layoutNodes(r.undo(r.board))).toEqual(before)
    expect(applyEdit(b, { do: 'place', node: 's2', at: { col: 3, row: 0 } }, 5)).toBeNull()
  })
  it('sends a step to another journey, or a new one, and brings it back with its lines', () => {
    const b = plan(), r = applyEdit(b, { do: 'journey', node: 's4', to: '' }, 5)!
    expect(pagesOf(r.board).map(p => p.board.nodes.map(n => n.id).join(' '))).toEqual(['s0 s1 s2 s3', 's4'])
    expect(r.said).toMatch(/new journey, journey-2/)
    const back = r.undo(r.board)
    expect(pagesOf(back)).toHaveLength(1); expect(back.edges).toHaveLength(4)
    const named = applyEdit(r.board, { do: 'journey-title', journey: 'journey-2', title: 'Sound' }, 6)!
    expect(applyBoard(named.board, { journeys: [{ id: 'journey-2', title: 'Other' }] }, 7).board.journeys![1]!.title).toBe('Sound')
    const joined = applyEdit(named.board, { do: 'journey', node: 's3', to: 'journey-2' }, 8)!
    expect(overlaps(layoutNodes(pagesOf(joined.board)[1]!.board))).toEqual([])
  })
})

it('puts loose steps together under the journey', () => {
  const b = applyBoard(plan(), { nodes: [{ id: 'x', title: 'X' }, { id: 'y', title: 'Y' }, { id: 'z', title: 'Z' }, { id: 'set', title: 'Set', at: { col: 2, row: 3 } }], edges: [{ from: 'z', to: 'y' }] }, 9).board, cells = layoutNodes(b)
  expect([...looseOf(b)].sort()).toEqual(['x', 'y', 'z'])
  expect(['x', 'z', 'y'].map(id => cells.get(id))).toEqual([{ col: 0, row: 4.5 }, { col: 1, row: 4.5 }, { col: 2, row: 4.5 }])
  expect(cells.get('set')).toEqual({ col: 2, row: 3 })
})

describe('looking things up', () => {
  const b = applyBoard(plan(), { tracks: [{ id: 'c', title: 'Cozinha', color: '#112233' }], nodes: [{ id: 's0', title: 'Fazer pão', track: 'c' }, { id: 's1', title: 'Oven', text: 'For the pao' }, { id: 'pick', title: 'Gas oven', type: 'decision', state: 'done', text: 'It heats fast.', rejected: [{ title: 'Wood oven', why: 'Too slow.' }, 'Microwave'] }], notes: [{ on: 'pick', kind: 'why', text: 'Bread needs steam.' }] }, 9).board
  it('finds steps whatever the accents, titles first', () => {
    expect(findSteps(b, 'pao').map(n => n.id)).toEqual(['s0', 's1'])
    expect(findSteps(b, 'COZINHA').map(n => n.id)).toEqual(['s0'])
    expect(findSteps(b, 'oven').map(n => n.id)).toEqual(['s1', 'pick'])
    expect(findSteps(b, '  ')).toEqual([]); expect(findSteps(b, 'zebra')).toEqual([])
  })
  it('gathers choices, with what was not chosen', () => {
    const asked: Board = { ...b, asks: [{ id: 'q', kind: 'question', text: 'Which flour?', options: ['Rye', 'Wheat'], answer: 'Rye', at: 5 }, { id: 'a', kind: 'approval', text: 'Start?', options: [], answer: 'Yes', at: 6 }, { id: 'o', kind: 'question', text: 'Salt?', options: [], at: 7 }] }
    expect(choicesOf(asked).map(c => [c.title, c.asked, c.why, c.rejected])).toEqual([
      ['Rye', 'Which flour?', [], [{ title: 'Wheat' }]],
      ['Gas oven', undefined, ['Bread needs steam.'], [{ title: 'Wood oven', why: 'Too slow.' }, { title: 'Microwave' }]],
    ])
  })
})
