import { useId } from 'react'
import { isTilted } from '../../shared/layout'
import type { Board, FloorLook } from '../../shared/types'
import type { Box } from '../camera'

/** The floor of a tilted board. Blocks get a quiet grid by themselves, unless a landscape or a drawing is already there. */
export const floorOf = (b: Board): FloorLook | undefined => (!isTilted(b) ? undefined : b.look.floor ?? (b.look.node === 'block' && !b.look.ground && b.look.backdrop.every(l => l.kind === 'sky' || l.kind === 'stars') ? { pattern: 'grid' } : undefined))
/** The same floor in a small picture, which has no backdrop behind it: the sky's colour takes its place. */
export const farFloorOf = (b: Board): FloorLook | undefined => { const f = floorOf(b), sky = b.look.backdrop.find(l => l.kind === 'sky'); return f || (isTilted(b) && b.look.ground) ? { ...(f ?? { pattern: 'plain' }), color: f?.color ?? (sky?.kind === 'sky' ? sky.colors.at(-1)! : 'var(--veil)') } : undefined }
/** Solid in the middle, then away without a step that the eye could take for an edge. */
const STOPS = [[0, 1], [0.42, 1], [0.56, 0.86], [0.7, 0.56], [0.84, 0.22], [0.94, 0.05], [1, 0]] as const
export const Fade = ({ id }: { id: string }) => <radialGradient id={id}>{STOPS.map(([at, o]) => <stop key={at} offset={at} stopColor="#fff" stopOpacity={o} />)}</radialGradient>

/** The floor under a tilted plan. It has no edge. It runs on wherever the person goes, and the window's own fade melts it into the backdrop. */
export function Floor({ floor, box, high }: { floor: FloorLook; box: Box; high: number }) {
  const id = useId(), pattern = floor.pattern ?? 'grid', c = { x: box.x + box.w / 2, y: box.y + box.h / 2 + high / 2 }
  const rx = box.w / 2 + 12000, ry = box.h / 2 + 8000
  const area = { x: c.x - rx, y: c.y - ry, width: rx * 2, height: ry * 2 }, line = floor.line ?? 'var(--on-sky)', soft = floor.line ? 1 : 0.17
  const size = pattern === 'waves' ? 400 : 200
  return <>
    <defs>
      <pattern id={`${id}p`} patternUnits="userSpaceOnUse" width={size} height={size} patternTransform={`matrix(1 .5 -1 .5 0 ${high})`}>
        {pattern === 'grid' && <g fill="none" stroke={line} opacity={soft}><path d="M40 0V200M80 0V200M120 0V200M160 0V200M0 40H200M0 80H200M0 120H200M0 160H200" strokeWidth="1" opacity=".8" /><path d="M0 0V200M200 0V200M0 0H200M0 200H200" strokeWidth="2.6" /></g>}
        {pattern === 'tiles' && <path d="M0 0H100V100H0ZM100 100H200V200H100Z" fill={line} opacity={soft * 0.6} />}
        {pattern === 'dots' && <g fill={line} opacity={Math.min(1, soft * 1.9)}>{[25, 75, 125, 175].flatMap(x => [25, 75, 125, 175].map(y => <circle key={`${x} ${y}`} cx={x} cy={y} r="3.4" />))}</g>}
        {pattern === 'waves' && <g fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" opacity={soft}>{[[40, 70], [250, 40], [150, 190], [330, 230], [60, 320], [230, 350]].map(([x, y]) => <path key={x} transform={`translate(${x} ${y}) rotate(-45)`} d="M0 0q8-8 16 0t16 0" />)}</g>}
      </pattern>
    </defs>
    {floor.color && <rect {...area} fill={floor.color} />}{pattern !== 'plain' && <rect {...area} fill={`url(#${id}p)`} />}
  </>
}
