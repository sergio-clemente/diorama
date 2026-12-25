import { useId } from 'react'
import { lay, type Point } from '../../shared/layout'
import { BLOCK } from '../../shared/tilt'
import type { BoardNode } from '../../shared/types'

const W = BLOCK.w / 2, D = BLOCK.d / 2
const line = (points: Point[], down = 0) => points.map(lay).map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${(q.y + down).toFixed(1)}`).join('')
/** Part of a rounded corner, from one angle to another; without a radius, the corner itself. */
const bend = (w: number, d: number, r: number, sx: number, sy: number, from: number, to: number): Point[] =>
  r < 1 ? [{ x: sx * w, y: sy * d }] : Array.from({ length: 9 }, (_, i) => { const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180; return { x: sx * (w - r) + r * Math.cos(a), y: sy * (d - r) + r * Math.sin(a) } })
/** The outline of a block's top, or of the floor under it, `more` around it. */
const top = (r: number, down = 0, more = 0) => { const [w, d, q] = [W + more, D + more, r + (r < 1 ? 0 : more)]; return `${line([...bend(w, d, q, -1, -1, 180, 270), ...bend(w, d, q, 1, -1, 270, 360), ...bend(w, d, q, 1, 1, 0, 90), ...bend(w, d, q, -1, 1, 90, 180)], down)}Z` }
/** The edge between top and walls, from the far left over the near corner to the far right. */
const edge = (r: number): Point[] => [...bend(W, D, r, -1, 1, 135, 90), ...bend(W, D, r, 1, 1, 90, 0), ...bend(W, D, r, 1, -1, 0, -45)]
const wall = (r: number, from: number, to: number) => { const e = edge(r); return `${line(e, from)}${line([...e].reverse(), to).replace('M', 'L')}Z` }
/** Where the title begins: the top left corner of the front. */
export const FRONT = lay({ x: -W, y: D })
/** Where the front turns into the side, on the screen. */
const TURN = W - D
/** Front and side are one wall; around the near corner one colour becomes the other. */
const Turning = ({ id, r, from, to }: { id: string; r: number; from: string; to: string }) => <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={TURN - r * 0.9} x2={TURN + r * 0.9 + 0.01} y1="0" y2="0"><stop className={from} offset="0" /><stop className={to} offset="1" /></linearGradient>

/** The block itself. What is not begun yet is only marked out; the side of one at work fills as it goes on. */
export function Block({ node, high, corner, still }: { node: BoardNode; high: number; corner: number; still: boolean }) {
  const id = useId(), full = node.state === 'working' ? Math.max(0.06, node.progress ?? 0) : 0, near = lay(bend(W, D, corner, 1, 1, 45, 45)[0]!)
  return (
    <svg className="block" width="1" height="1" aria-hidden="true">
      <defs><Turning id={`${id}w`} r={corner} from="tofront" to="toside" /><Turning id={`${id}f`} r={corner} from="tofront" to="totrack" /></defs>
      <path className="shade" d={top(corner, high + 7, 5)} />
      {node.state === 'working' && !still && <path className="pulse" d={top(corner, high)} style={{ transformOrigin: `0 ${high}px` }} />}
      <path className="halo" d={top(corner, high, 11)} />
      <path className="wall" d={wall(corner, 0, high)} fill={`url(#${id}w)`} />
      {full > 0 && <><path className="full" d={wall(corner, high * (1 - full), high)} fill={`url(#${id}f)`} /><path className="mark-line" d={line([...bend(W, D, corner, 1, 1, 20, 0), ...bend(W, D, corner, 1, -1, 0, -45)], high * (1 - full))} /><path className="outline" d={wall(corner, 0, high)} /></>}
      {corner < 9 && <path className="outline" d={`M${near.x} ${near.y}v${high}`} style={{ opacity: 1 - corner / 9 }} />}
      <path className="top" d={top(corner)} />
    </svg>
  )
}
/** Seen from far away: the block without its words. */
export function FarBlock({ at, high, corner, color, begun }: { at: Point; high: number; corner: number; color: string; begun: boolean }) {
  const id = useId()
  return <g transform={`translate(${at.x} ${at.y})`} stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={TURN - corner * 0.9} x2={TURN + corner * 0.9 + 0.01} y1="0" y2="0"><stop offset="0" style={{ stopColor: begun ? `color-mix(in srgb, ${color} 45%, var(--surface))` : 'var(--surface)' }} /><stop offset="1" style={{ stopColor: begun ? color : 'color-mix(in srgb, var(--muted) 30%, var(--surface))' }} /></linearGradient>
    <path d={wall(corner, 0, high)} fill={`url(#${id})`} /><path d={top(corner)} fill="var(--surface)" />
  </g>
}
