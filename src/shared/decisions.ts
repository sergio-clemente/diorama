import type { Board, BoardNode } from './types'

/** A choice, why it was made, and what it was made against. */
export interface Choice { id: string; node?: BoardNode | undefined; title: string; text?: string | undefined; why: string[]; rejected: { title: string; why?: string }[]; at?: number | undefined; /** The person made it: this is what they were asked. */ asked?: string | undefined; open: boolean }
export function choicesOf(b: Board): Choice[] {
  const made = b.nodes.filter(n => n.type === 'decision' || n.rejected?.length).map<Choice>(n => ({
    id: n.id, node: n, title: n.title, text: n.text, why: b.notes.filter(x => x.on === n.id && x.kind === 'why').map(x => x.text),
    rejected: n.rejected ?? [], at: n.endedAt ?? n.startedAt, open: n.state !== 'done' && n.state !== 'skipped',
  }))
  const said = b.asks.filter(a => a.kind === 'question' && a.answer !== undefined).map<Choice>(a => ({
    id: a.id, node: b.nodes.find(n => n.id === a.node), title: a.answer!, asked: a.text, why: [], rejected: a.options.filter(o => o !== a.answer).map(title => ({ title })),
    at: b.feedback.find(f => f.on === a.id && f.kind === 'answer')?.at ?? a.at, open: false,
  }))
  return [...made, ...said].sort((x, y) => Number(x.open) - Number(y.open) || (x.at ?? Infinity) - (y.at ?? Infinity))
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Steps that have every word, those with the words in the title first. */
export function findSteps(b: Board, text: string): BoardNode[] {
  const words = plain(text).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const track = new Map(b.tracks.map(t => [t.id, t.title]))
  return b.nodes.flatMap(n => {
    const title = plain(n.title), rest = plain([n.text, n.now, n.by, track.get(n.track ?? ''), ...(n.items ?? []).map(i => i.text)].filter(Boolean).join(' '))
    if (!words.every(w => title.includes(w) || rest.includes(w))) return []
    return [{ n, rank: title.startsWith(words[0]!) ? 0 : words.every(w => title.includes(w)) ? 1 : 2 }]
  }).sort((a, c) => a.rank - c.rank).map(x => x.n)
}
