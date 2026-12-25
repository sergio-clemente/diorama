import { useEffect, useRef } from 'react'
import type { Board } from '../../shared/types'

export type Chime = 'waiting' | 'failed' | 'milestone' | 'done'
/** Struck wood and glass, quiet and short. Seconds after the start, and pitch. */
const NOTES: Record<Chime, [number, number][]> = {
  done: [[0, 523.25], [0.11, 783.99]],
  milestone: [[0, 523.25], [0.12, 659.25], [0.24, 783.99], [0.4, 1046.5]],
  waiting: [[0, 587.33], [0.2, 880]],
  failed: [[0, 392], [0.18, 311.13]],
}
export function play(ctx: BaseAudioContext, kind: Chime): void {
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'; soft.frequency.value = 2400; soft.connect(ctx.destination)
  for (const [at, pitch] of NOTES[kind]) for (const [times, loud, long] of [[1, 0.07, 1.1], [2.01, 0.018, 0.5]] as const) {
    const t = ctx.currentTime + 0.02 + at, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = pitch * times
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    o.connect(g).connect(soft); o.start(t); o.stop(t + long + 0.05)
  }
}
let ctx: AudioContext | undefined
const ring = (kind: Chime) => { try { ctx ??= new AudioContext(); ctx.resume().catch(() => undefined); play(ctx, kind) } catch { /* no sound here */ } }

/** The one thing worth hearing about a change, what needs the person first. */
export function heard(a: Board, b: Board): Chime | undefined {
  const was = new Map(a.nodes.map(n => [n.id, n.state])), to = (state: string) => b.nodes.filter(n => n.state === state && was.has(n.id) && was.get(n.id) !== state)
  if (to('waiting').length || b.asks.some(q => q.answer === undefined && !a.asks.some(o => o.id === q.id))) return 'waiting'
  if (to('failed').length) return 'failed'
  const done = to('done')
  return done.some(n => n.type === 'milestone') ? 'milestone' : done.length ? 'done' : undefined
}
export function useSounds(board: Board | null, on: boolean): void {
  const was = useRef(board)
  useEffect(() => {
    const a = was.current
    was.current = board
    const kind = on && a && board && a !== board && a.id === board.id ? heard(a, board) : undefined
    if (kind) ring(kind)
  }, [board, on])
  const before = useRef(on)
  // Turned on, it lets them hear what to expect.
  useEffect(() => { if (on && !before.current) ring('done'); before.current = on }, [on])
}
