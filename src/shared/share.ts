import type { Board } from './types'

/** The board as others may see it: what the work is and how it went, without the talk with the agent, the session, or where files are. */
export function forSharing(b: Board): Board {
  const { session: _session, archived: _archived, held: _held, ...rest } = b
  return {
    ...rest, isExample: true, live: false, busy: false, agents: [], feedback: [], log: [], views: b.views.filter(v => v !== 'agents'),
    asks: b.asks.filter(a => a.kind === 'question' && a.answer !== undefined),
    nodes: b.nodes.map(({ now: _now, sceneWanted: _wanted, saidAt: _said, held: _own, ...n }) => ({ ...n, ...(n.results ? { results: n.results.filter(r => r.kind !== 'file') } : {}) })),
  }
}

/** Whether a font file is needed for a text: its `unicode-range` holds one of the characters. */
export function covers(range: string | undefined, text: string): boolean {
  if (!range) return true
  const spans = range.split(',').map(r => /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(r.trim())).filter(m => !!m).map(m => [parseInt(m[1]!.replace(/\?/g, '0'), 16), parseInt(m[2] ?? m[1]!.replace(/\?/g, 'f'), 16)] as const)
  for (const c of new Set(text)) { const p = c.codePointAt(0)!; if (spans.some(([a, z]) => p >= a && p <= z)) return true }
  return false
}
