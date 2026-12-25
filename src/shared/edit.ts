import { pagesOf } from './journeys'
import { PLATE, layoutNodes, looseOf, overlaps, rowOf } from './layout'
import type { Board, BoardNode, Edit } from './types'

type Cell = { col: number; row: number }
/** Whether a step may stand there: no title on another step's title or picture. */
export function fits(page: Board, id: string, at: Cell): boolean {
  const cells = new Map(layoutNodes(page)).set(id, at)
  return !overlaps(cells, PLATE + 8, page.look.node === 'note' ? 156 : page.nodes.some(n => n.picture) ? 184 : 148, rowOf(page)).some(p => p.includes(id))
}

/** Journeys the board found by itself become its own, so that one can be changed. */
function own(b: Board): Board {
  if (b.journeys?.length) return b
  const pages = pagesOf(b), of = new Map(pages.flatMap(p => p.board.nodes.map(n => [n.id, p.id] as const)))
  return { ...b, journeys: pages.map(p => ({ id: p.id })), nodes: b.nodes.map(n => ({ ...n, journey: of.get(n.id)! })) }
}

export interface Edited { board: Board; /** What the agent is told. */ said: string; /** What it is about, so that a second change of the same thing replaces the first. */ on: string; undo: (b: Board) => Board }
/** What the person changes with their own hands. It holds at once, and the agent cannot change it back. */
export function applyEdit(was: Board, e: Edit, now: number): Edited | null {
  if (e.do === 'board-title') {
    const title = e.title.trim().slice(0, 90)
    return title && title !== was.title ? { board: { ...was, title, held: true, updatedAt: now }, said: `The user named this board "${title}". Keep that name.`, on: 'board', undo: b => ({ ...b, title: was.title, held: was.held }) } : null
  }
  if (e.do === 'journey-title') {
    const b = own(was), j = b.journeys!.find(x => x.id === e.journey), title = e.title.trim().slice(0, 40)
    if (!j || !title || title === j.title) return null
    const set = (x: Board, t: string | undefined, held: boolean | undefined): Board => ({ ...x, journeys: own(x).journeys!.map(y => (y.id === j.id ? { ...y, title: t, held } : y)) })
    return { board: { ...set(b, title, true), updatedAt: now }, said: `The user named the journey ${j.id} "${title}". Keep that name.`, on: j.id, undo: x => set(own(x), j.title, j.held) }
  }
  const node = was.nodes.find(n => n.id === e.node)
  if (!node) return null
  const one = (b: Board, f: (n: BoardNode) => BoardNode): Board => ({ ...b, nodes: b.nodes.map(n => (n.id === node.id ? f(n) : n)) })
  if (e.do === 'title') {
    const title = e.title.trim().slice(0, 90)
    if (!title || title === node.title) return null
    return { board: { ...one(was, n => ({ ...n, title, held: { ...n.held, title: true } })), updatedAt: now }, said: `The user renamed the step ${node.id} from "${node.title}" to "${title}". Keep that name.`, on: `${node.id}:title`, undo: b => one(b, n => ({ ...n, title: node.title, held: { ...n.held, title: node.held?.title } })) }
  }
  const page = pagesOf(was).find(p => p.board.nodes.some(n => n.id === node.id))!
  if (e.do === 'place') {
    if (![e.at.col, e.at.row].every(Number.isFinite) || !fits(page.board, node.id, e.at)) return null
    // The others stay where they are: none may slide into the gap.
    const cells = layoutNodes(page.board), loose = looseOf(page.board), before = new Map(page.board.nodes.map(n => [n.id, n.at]))
    const nodes = was.nodes.map(n => (n.id === node.id ? { ...n, at: e.at, held: { ...n.held, at: true } } : cells.has(n.id) && !n.at && !loose.has(n.id) ? { ...n, at: cells.get(n.id)! } : n))
    return { board: { ...was, nodes, updatedAt: now }, said: `The user moved "${node.title}" (${node.id}) on the map. Leave it there.`, on: `${node.id}:at`, undo: b => ({ ...b, nodes: b.nodes.map(n => (n.id === node.id ? { ...n, at: before.get(n.id), held: { ...n.held, at: node.held?.at } } : before.has(n.id) && !before.get(n.id) ? { ...n, at: undefined } : n)) }) }
  }
  const b = own(was), isNew = e.to === ''
  let to = e.to
  if (isNew) for (let i = b.journeys!.length + 1; !to || b.journeys!.some(j => j.id === to); i++) to = `journey-${i}`
  if (!isNew && !b.journeys!.some(j => j.id === to)) return null
  if (page.id === to || (isNew && page.board.nodes.length < 2)) return null
  // It goes behind the last step there; lines cannot follow it to another page.
  const there = [...layoutNodes(pagesOf(b).find(p => p.id === to)?.board ?? { ...b, nodes: [], edges: [] }).values()]
  const end = there.length ? there.reduce((x, y) => (y.col > x.col ? y : x)) : undefined
  const cut = b.edges.filter(x => x.from === node.id || x.to === node.id), name = b.journeys!.find(j => j.id === to)?.title
  const board: Board = { ...one(b, n => ({ ...n, journey: to, at: end ? { col: end.col + 1, row: end.row } : { col: 0, row: 0 }, held: { ...n.held, at: undefined, journey: true } })), journeys: isNew ? [...b.journeys!, { id: to }] : b.journeys!, edges: b.edges.filter(x => !cut.includes(x)), updatedAt: now }
  return {
    board, on: `${node.id}:journey`,
    said: `The user moved "${node.title}" (${node.id}) to ${isNew ? `a new journey, ${to}. Give it a name` : `the journey ${name ? `"${name}" (${to})` : to}`}.${cut.length ? ' Its old lines are gone: join it to the steps there if one leads to it.' : ''}`,
    undo: x => ({ ...one(x, n => ({ ...n, journey: page.id, at: node.at, held: node.held })), journeys: isNew && !x.nodes.some(n => n.id !== node.id && n.journey === to) ? x.journeys!.filter(j => j.id !== to) : x.journeys, edges: [...x.edges, ...cut.filter(c => !x.edges.some(y => y.id === c.id) && [c.from, c.to].every(i => x.nodes.some(n => n.id === i)))] }),
  }
}
