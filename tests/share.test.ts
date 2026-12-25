import { describe, expect, it } from 'vitest'
import { addResults, applyBoard, newBoard } from '../src/shared/model'
import { momentsBetween } from '../src/shared/history'
import { covers, forSharing } from '../src/shared/share'
import type { Board } from '../src/shared/types'
import { tongueOf, voiceFor } from '../src/renderer/ui/voice'
import { heard } from '../src/renderer/ui/sounds'

const plan = () => applyBoard({ ...newBoard('Trip', 1, 'trip'), session: 'secret-session' }, { nodes: [{ id: 'a', title: 'A', now: 'secret-now', state: 'working' }, { id: 'b', title: 'B', type: 'milestone' }], edges: [{ from: 'a', to: 'b' }] }, 2).board
const picture = (id: string, src = '/results/trip/0123456789abcdef.png') => ({ id, title: id, kind: 'picture' as const, src })

it('keeps what a step produced, one of each name', () => {
  let b = addResults(plan(), 'a', [picture('one'), { id: 'doc', title: 'Doc', kind: 'file', path: 'C:\\x\\secret-file.md' }])
  expect(momentsBetween(plan(), b, 9).filter(m => m.node === 'a').map(m => m.kind)).toEqual(['result'])
  b = addResults(b, 'a', [picture('one', '/results/trip/ffffffffffffffff.png'), { id: 'doc', remove: true }])
  expect(b.nodes[0]!.results).toEqual([picture('one', '/results/trip/ffffffffffffffff.png')])
  expect(addResults(b, 'nobody', [picture('x')]).nodes).toEqual(b.nodes)
})

it('shares the work, not the talk, the session or where files are', () => {
  const b: Board = {
    ...addResults(plan(), 'a', [picture('one'), { id: 'doc', title: 'Doc', kind: 'file', path: 'C:\\x\\secret-file.md' }]),
    feedback: [{ id: 'f', kind: 'comment', text: 'secret-comment', state: 'done', at: 1 }], log: [{ at: 1, text: 'secret-log' }], agents: [{ id: 'secret-agent', name: 'X', state: 'running', tools: 1, startedAt: 1 }],
    asks: [{ id: 'q', kind: 'question', text: 'Rye?', options: [], answer: 'Yes', at: 1 }, { id: 'o', kind: 'question', text: 'secret-open', options: [], at: 1 }, { id: 'p', kind: 'approval', text: 'secret-approval', options: [], answer: 'Yes', at: 1 }], views: ['timeline', 'agents'],
  }
  const s = forSharing(b)
  expect(JSON.stringify(s)).not.toMatch(/secret/)
  expect(s).toMatchObject({ isExample: true, live: false, views: ['timeline'], asks: [{ id: 'q' }] })
  expect(s.nodes[0]!.results).toEqual([picture('one')])
})
it('takes only the fonts a text needs', () => {
  expect(covers('U+0000-00FF, U+0131', 'pão')).toBe(true)
  expect(covers('U+460-52F,U+1C80', 'pão')).toBe(false)
  expect(covers('U+4??', 'Б')).toBe(true)
  expect(covers(undefined, '')).toBe(true)
})
describe('the voice', () => {
  it('hears which language a text is in', () => {
    expect(tongueOf('Then we light the lanterns. Friday at nine.', 'pt')).toBe('en')
    expect(tongueOf('O que não pode faltar é a tinta da parede.', 'en')).toBe('pt')
    expect(tongueOf('Los barcos llegan por la mañana y no hay viento.', 'en')).toBe('es')
    expect(tongueOf('Kyoto', 'pt')).toBe('pt')
  })
  it('never picks a voice that would send the words away', () => {
    const v = (lang: string, name: string, localService = true) => ({ lang, name, localService, default: false }) as SpeechSynthesisVoice
    expect(voiceFor([v('en-US', 'Online', false), v('en-GB', 'Here')], 'en')?.name).toBe('Here')
    expect(voiceFor([v('en-US', 'Online', false)], 'en')).toBeUndefined()
  })
})
it('rings once for a change, for what needs the person first', () => {
  const b = plan(), to = (a: string, c: string): Board => ({ ...b, nodes: b.nodes.map((n, i) => ({ ...n, state: (i ? c : a) as 'done' })) })
  expect(heard(b, to('done', 'planned'))).toBe('done'); expect(heard(b, to('done', 'done'))).toBe('milestone')
  expect(heard(b, to('done', 'waiting'))).toBe('waiting'); expect(heard(b, to('failed', 'planned'))).toBe('failed'); expect(heard(b, { ...b })).toBeUndefined()
})
