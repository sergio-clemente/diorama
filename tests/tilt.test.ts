import { describe, expect, it } from 'vitest'
import { COL, lay, unlay, type Site } from '../src/shared/layout'
import { applyBoard, newBoard } from '../src/shared/model'
import { BLOCK, plank, sayOn } from '../src/shared/tilt'

const ROW = 216, HIGH = 43
const at = (col: number, row: number): Site => ({ x: col * COL, y: row * ROW })
describe('blocks on a tilted floor', () => {
  it('goes to the picture and back', () => {
    for (const p of [{ x: 0, y: 0 }, { x: 244, y: -216 }, { x: -31, y: 77 }]) { const q = unlay(lay(p)); expect(q.x).toBeCloseTo(p.x); expect(q.y).toBeCloseTo(p.y) }
    // Two across for one down.
    expect(lay({ x: 100, y: 0 })).toEqual({ x: 100, y: 50 })
  })
  it('lays every line clear of titles and other blocks, wherever the two ends stand', () => {
    const cells = Array.from({ length: 16 }, (_, i) => [i % 4, Math.floor(i / 4)] as const)
    for (const a of cells) for (const b of cells) {
      if (a === b) continue
      const others = cells.filter(c => c !== a && c !== b).map(c => at(...c)), { points, hits } = plank(at(...a), at(...b), others, HIGH)
      expect(hits, `${a} to ${b}`).toBe(0)
      // Along the grid only.
      for (let i = 1; i < points.length; i++) expect(Math.min(Math.abs(points[i]!.x - points[i - 1]!.x), Math.abs(points[i]!.y - points[i - 1]!.y))).toBeLessThan(0.01)
      const z = points.at(-1)!, t = at(...b)
      expect(Math.abs(z.x - t.x) < BLOCK.w / 2 && Math.abs(z.y - t.y) < BLOCK.d / 2, 'it ends on the block').toBe(true)
    }
  })
  it('writes on a line only what fits', () => {
    const next = plank(at(0, 0), at(1, 0), [], HIGH).points, far = plank(at(0, 0), at(2, 0), [], HIGH).points
    expect(sayOn(next, 'all of them', HIGH)).toBeUndefined()
    expect(sayOn(far, 'all of them', HIGH)?.turn).toBe(0)
  })
})

describe('the endless floor', () => {
  const read = (look: unknown, was = newBoard('b', 1)) => applyBoard(was, { title: 'T', nodes: [{ id: 'a', title: 'A' }], look } as never, 2)
  it('is kept, changed in part and taken away', () => {
    const one = read({ node: 'block', floor: { pattern: 'dots', color: '#112233' } })
    expect(one.board.look.floor).toEqual({ pattern: 'dots', color: '#112233' })
    const two = read({ floor: { line: '#445566' } }, one.board)
    expect(two.board.look.floor).toEqual({ pattern: 'dots', color: '#112233', line: '#445566' })
    expect(read({ floor: null }, two.board).board.look.floor).toBeUndefined()
  })
  it('says what it cannot read', () => { expect(read({ floor: { pattern: 'marble' } }).issues.some(i => i.where === 'look.floor' && i.level === 'fix')).toBe(true) })
  it('keeps the wish for a ground without a fade', () => { expect(read({ ground: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1z"/></svg>', at: { col: 0, row: 0 }, size: { cols: 1, rows: 1 }, fade: false } }).board.look.ground?.fade).toBe(false) })
})
