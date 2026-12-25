import type { Board } from './types'

/** Why the board may no longer be true about a step. */
export interface Doubt { node: string; why: 'idle' | 'left' | 'parts' | 'quiet' | 'answered' | 'stopped'; since: number }
export const QUIET = 10 * 60_000

/**
 * Steps that say they are being worked on, or wait, when what the board can see says otherwise. A step an agent works on right
 * now is never in doubt.
 */
export function doubtsOf(b: Board, now: number): Doubt[] {
  if (b.isExample) return []
  const running = b.agents.filter(a => a.state === 'running' && a.id !== 'main')
  return b.nodes.flatMap<Doubt>(n => {
    const said = Math.max(n.saidAt ?? 0, n.startedAt ?? 0)
    if (n.state === 'waiting') {
      const asks = b.asks.filter(a => a.node === n.id)
      const heard = b.feedback.filter(f => asks.some(a => a.id === f.on) && f.kind === 'answer' && f.state !== 'queued').at(-1)
      return asks.length && asks.every(a => a.answer !== undefined) && heard && said < heard.at ? [{ node: n.id, why: 'answered', since: heard.at }] : []
    }
    if (n.state !== 'working' || running.some(a => a.node === n.id)) return []
    if (!b.live) return [{ node: n.id, why: 'stopped', since: said }]
    const left = Math.max(0, ...b.agents.filter(a => a.node === n.id).map(a => a.endedAt ?? 0))
    if (left > said) return [{ node: n.id, why: 'left', since: left }]
    if (n.items?.length && n.items.every(i => i.done)) return [{ node: n.id, why: 'parts', since: said }]
    if (!b.busy && !running.length) return [{ node: n.id, why: 'idle', since: said }]
    return now - said > QUIET ? [{ node: n.id, why: 'quiet', since: said }] : []
  })
}

/** What the agent reads about it. */
export function wordsForDoubts(b: Board, doubts: Doubt[], now: number): string {
  if (!doubts.length) return ''
  const line = (d: Doubt) => {
    const n = b.nodes.find(x => x.id === d.node)!, name = `"${n.title}" (${n.id})`
    switch (d.why) {
      case 'left': return `${name} says "working", but its agent has ended. Look at its work, then say how it stands.`
      case 'parts': return `${name} says "working", but all its items are done.`
      case 'answered': return `${name} says "waiting", but the user has answered.`
      case 'quiet': return `${name} says "working", with no word for ${Math.round((now - d.since) / 60_000)} minutes.`
      default: return `${name} still says "working" from before.`
    }
  }
  return `The Diorama board may be out of date:\n${doubts.map(d => `- ${line(d)}`).join('\n')}\nReport how each stands now with \`mcp__diorama__update\`, in the same message as your next step. Say \`done\` only for what you checked.`
}
