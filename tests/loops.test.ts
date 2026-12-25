import { describe, expect, it } from 'vitest'
import { applyEdit } from '../src/shared/edit'
import { beatsOf, boardAt, newsSince, remembering } from '../src/shared/history'
import { pagesOf, storyOf } from '../src/shared/journeys'
import { MOST, anglesOf, layoutNodes, layoutPlan, overlaps, ringClashes, rowOf } from '../src/shared/layout'
import { circles, comingOf, countOf, entriesOf, isLate, isSilent, later, readTime, roundOf } from '../src/shared/loops'
import { applyBoard, applyUpdate, newBoard, wordsFor } from '../src/shared/model'
import type { Board } from '../src/shared/types'

const M = 60_000
const plan = (loop: Record<string, unknown> = { until: 'it holds' }, more: Record<string, unknown> = {}): Board => applyBoard(newBoard('Work', 1, 'work'), {
  tracks: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
  nodes: [{ id: 'plan', title: 'Plan', track: 'a', state: 'done' }, ...['build', 'test', 'fix'].map(id => ({ id, title: id, track: 'b' })), { id: 'ship', title: 'Ship', track: 'a' }],
  edges: [{ from: 'plan', to: 'build' }, { from: 'fix', to: 'build' }, { from: 'test', to: 'ship' }], loops: [{ id: 'l', title: 'Make it hold', steps: ['build', 'test', 'fix'], ...loop }], ...more,
}, 1).board
const say = (b: Board, at: number, updates: Record<string, unknown>[], rounds: Record<string, unknown>[] = []) => { const r = applyUpdate(b, updates, 'Claude', at, rounds); return { ...r, board: remembering(b, r.board, at) } }
const round = (b: Board, at: number, words: Record<string, unknown>) => {
  let x = b
  for (const [i, id] of ['build', 'test', 'fix'].entries()) { x = say(x, at + i * M, [{ node: id, state: 'working' }]).board; if (i < 2) x = say(x, at + i * M + M / 2, [{ node: id, state: 'done' }]).board }
  return say(x, at + 3 * M, [{ node: 'fix', state: 'done' }], [{ loop: 'l', ...words }])
}

describe('loops', () => {
  it('joins the steps itself and drops the line back', () => {
    const b = plan()
    expect(b.edges.map(e => `${e.from} ${e.to}`).sort()).toEqual(['build test', 'plan build', 'test fix', 'test ship'])
    expect(circles(b)).toEqual([])
    const { issues, board } = applyBoard(b, { loops: [{ id: 'l', remove: true }], edges: [{ from: 'fix', to: 'build' }] }, 2)
    expect(circles(board)).toEqual(['build', 'test', 'fix'])
    expect(issues.find(i => i.text.includes('Make them a loop'))?.level).toBe('fix')
  })
  it('keeps every round, and sets the steps back for the next', () => {
    const r = round(plan(), 10 * M, { score: '3 broke', result: 'Refunds', why: 'Rounding', ok: false }), l = r.board.loops![0]!
    expect(r.issues).toEqual([])
    expect(l.past[0]).toMatchObject({ n: 1, score: '3 broke', ok: false, from: 10 * M, at: 13 * M })
    expect(l.past[0]!.steps!.test).toEqual({ state: 'done', from: 11 * M, to: 11.5 * M })
    expect(r.board.nodes.filter(n => l.steps.includes(n.id)).map(n => [n.state, n.startedAt])).toEqual([['planned', undefined], ['planned', undefined], ['planned', undefined]])
    expect(roundOf(l)).toBe(2)
  })
  it('knows a new round when the first step begins again, also when its words come in the same report', () => {
    let b = plan(); for (const id of ['build', 'test']) b = say(b, 5, [{ node: id, state: 'done' }]).board
    const quiet = say(b, 9, [{ node: 'build', state: 'working' }])
    expect(roundOf(quiet.board.loops![0]!)).toBe(2)
    expect(quiet.issues.map(i => i.text).join()).toContain('Round 2 has begun')
    const told = say(b, 9, [{ node: 'build', state: 'working' }], [{ loop: 'l', score: '1 broke' }])
    expect(told.issues).toEqual([]); expect(told.board.loops![0]!.past).toHaveLength(1); expect(told.board.loops![0]!.past[0]!.score).toBe('1 broke')
    expect(say(told.board, 10, [], [{ loop: 'l', round: 7, score: 'x' }]).issues[0]!.text).toContain('not over yet')
  })
  it('ends when the goal is met, and leaves out what was not needed', () => {
    const b = say(plan(), 5, [{ node: 'build', state: 'done' }, { node: 'test', state: 'done' }], [{ loop: 'l', done: true, score: 'All pass' }]).board
    expect(b.nodes.find(n => n.id === 'fix')!.state).toBe('skipped')
    expect(countOf(b)).toMatchObject({ done: 2, all: 3, going: 0 })
    expect(say(b, 6, [], [{ loop: 'l', score: 'more' }]).issues[0]!.text).toContain('It has ended')
  })
  it('counts as one thing, by its rounds when their number is known', () => {
    expect(countOf(plan())).toMatchObject({ done: 1, all: 3, share: 1 / 3 })
    const b = round(plan({ times: 4 }), 10, { score: 'ok' }).board
    expect(countOf(b).share).toBeCloseTo((1 + 0.25) / 3)
    let x = b; for (let i = 0; i < 3; i++) x = round(x, 1000 * M * (i + 1), {}).board
    expect(x.loops![0]!.done).toBe(true)
    expect(countOf(plan({ every: 'Every day' }))).toMatchObject({ done: 1, all: 2, going: 1 })
  })
  it('says what is missing', () => {
    const texts = (loop: Record<string, unknown>) => applyBoard(plan(), { loops: [loop] }, 2).issues.map(i => i.text).join('\n')
    expect(texts({ id: 'm', steps: ['plan'] })).toContain('Say what ends it')
    expect(texts({ id: 'm', steps: ['nowhere', 'plan'], times: 2 })).toContain('There is no node "nowhere"')
    expect(texts({ id: 'm', steps: ['build', 'plan'], times: 2 })).toContain('build is on another loop')
    expect(texts({ id: 'l', next: 'soon' })).toContain('Write `next` as')
    expect(applyUpdate(plan(), [], undefined, 2, [{ loop: 'x' }]).issues[0]!.text).toContain('There are: l')
  })
  it('gives every step on a ring its room, whatever their number and drawings', () => {
    const picture = '<svg viewBox="0 0 138 100"></svg>'
    for (const drawn of [false, true]) for (let n = 1; n <= MOST; n++) {
      const ids = Array.from({ length: n }, (_, i) => `s${i}`)
      const b = applyBoard(newBoard('R', 1, 'r'), { tracks: [{ id: 'x', title: 'X' }, { id: 'y', title: 'Y' }, { id: 'z', title: 'Z' }], nodes: ['in', ...ids, 'out', 'side', 'under'].map(id => ({ id, title: id, track: id === 'side' ? 'x' : id === 'under' ? 'z' : 'y', ...(drawn ? { picture } : {}) })), edges: [{ from: 'in', to: 's0' }, { from: 's0', to: 'out' }, { from: 'in', to: 'side' }, { from: 'in', to: 'under' }], loops: [{ id: 'g', steps: ids, times: 2 }] }, 1).board
      const { cells, rings } = layoutPlan(b)
      expect(anglesOf(n).every(a => Math.abs(Math.sin((a * Math.PI) / 180)) > 0.3)).toBe(true)
      expect(overlaps(cells, 184, drawn ? 184 : 148, rowOf(b)), `${n} ${drawn}`).toEqual([])
      expect(ringClashes(cells, rings, rowOf(b), drawn), `${n} ${drawn}`).toEqual([])
      expect(applyBoard(b, {}, 2).issues.filter(i => i.level === 'fix')).toEqual([])
    }
  })
  it('moves as one when the person drags a step, and stays there', () => {
    const b = plan(), was = layoutNodes(b), r = applyEdit(b, { do: 'place', node: 'test', at: { col: was.get('test')!.col, row: was.get('test')!.row + 3 } }, 5)!, is = layoutNodes(r.board)
    for (const id of ['build', 'test', 'fix']) expect(is.get(id)!.row - was.get(id)!.row).toBeCloseTo(3)
    expect(is.get('plan')).toEqual(was.get('plan'))
    expect(r.said).toContain('moved the loop')
    expect(layoutNodes(applyBoard(r.board, { loops: [{ id: 'l', at: { col: 0, row: 0 } }] }, 6).board).get('fix')).toEqual(is.get('fix'))
    expect(layoutNodes(r.undo(r.board))).toEqual(was)
    expect(applyEdit(b, { do: 'place', node: 'plan', at: { col: was.get('test')!.col, row: 0 } }, 5)).toBeNull()
  })
  it('is seen again as it was', () => {
    let b = remembering(undefined, plan(), 1); b = round(b, 10 * M, { score: '3 broke' }).board; b = round(b, 20 * M, { score: '1 broke' }).board
    const then = boardAt(b, 21.7 * M)
    expect(roundOf(then.loops![0]!)).toBe(2)
    expect(then.nodes.filter(n => n.state === 'done').map(n => n.id)).toEqual(['plan', 'build', 'test'])
    expect(boardAt(b, 13 * M - 1).nodes.find(n => n.id === 'fix')!.state).toBe('done')
    const beats = beatsOf(b), ends = beats.flatMap((x, i) => (x.what[0]!.kind === 'round' ? [i] : []))
    expect(ends.map(i => [beats[i]!.what.length, beats[i - 1]!.what.at(-1)])).toEqual([1, 2].map(() => [1, { node: 'fix', kind: 'state', state: 'done', n: undefined }]))
    expect(newsSince(b, 9 * M).map(n => [n.node.id, n.kind])).toEqual([['build', 'round']])
  })
  it('is told once, as a whole, and lives on the page of its steps', () => {
    expect(storyOf(plan(), false).map(s => s.id)).toEqual(['plan', 'loop-l', 'build', 'test', 'fix', 'ship'])
    const two = applyBoard(plan(), { journeys: [{ id: 'x', title: 'X' }], journey: 'x', nodes: ['p', 'q', 'r', 's'].map(id => ({ id, title: id })), edges: [{ from: 'p', to: 'q' }], loops: [{ id: 'm', steps: ['q', 'r'], times: 2 }] }, 3).board
    expect(pagesOf(two).map(p => p.board.loops!.map(l => l.id))).toEqual([['l'], ['m']])
    expect(wordsFor(two, [{ id: 'f', kind: 'change', on: 'm', text: 'Stop', state: 'queued', at: 1 }])).toContain('the loop "m" (loop m): Stop')
  })
})

describe('dates', () => {
  const nine = readTime('2027-01-15T09:00')!
  it('reads days and times as this computer has them', () => {
    expect(new Date(readTime('2027-01-15')!).getDate()).toBe(15); expect(new Date(nine).getHours()).toBe(9)
    expect(readTime('2027-01-15 09:00')).toBe(nine); expect(readTime('next week')).toBeUndefined()
  })
  it('keeps the hour from day to day, and knows its rhythm', () => {
    for (let i = 0, at = nine; i < 370; i++, at = later(at, '1d')) expect(new Date(at).getHours()).toBe(9)
    const b = plan({ every: 'Every morning', gap: '1d', next: '2027-01-15T09:00', last: '2027-01-18' }), l = b.loops![0]!
    expect(comingOf(l, Infinity).map(t => new Date(t).getDate())).toEqual([15, 16, 17])
    const after = round(b, nine, { score: 'Fine' }).board.loops![0]!
    expect(after.next).toBe(later(nine, '1d')); expect(after.past[0]!.ok).toBe(true)
    // Late to the word: the next run is the next one still to come.
    expect(round(b, nine + 30 * 3_600_000, {}).board.loops![0]!.next).toBe(later(later(nine, '1d'), '1d'))
    expect(round(b, nine + 80 * 3_600_000, {}).board.loops![0]!.done).toBe(true)
  })
  it('says when nothing was heard, and what is past its day', () => {
    const b = plan({ every: 'Every morning', next: '2027-01-15T09:00' }, {}), l = b.loops![0]!
    expect([nine - M, nine + 5 * M, nine + 11 * M].map(t => isSilent(b, l, t))).toEqual([false, false, true])
    expect(isSilent(say(b, nine, [{ node: 'build', state: 'working' }]).board, l, nine + 60 * M)).toBe(false)
    const due = applyBoard(b, { nodes: [{ id: 'ship', due: '2027-01-15' }] }, 2).board, ship = due.nodes.find(n => n.id === 'ship')!
    expect([nine, nine + 86_400_000].map(t => isLate(ship, t))).toEqual([false, true])
    expect(entriesOf(due, nine + 9e8, nine - 1).map(e => e.kind)).toEqual(['due', 'next'])
  })
})
