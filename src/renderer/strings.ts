import { createContext, useContext } from 'react'
import type { NodeState } from '../shared/types'

const en = {
  lang: 'en',
  replay: 'Replay', beginning: 'Before it began', backToNow: 'Back to now', watchIt: 'Watch it happen', andMore: (n: number) => `and ${n} more`,
  sinceTitle: 'Since you last looked', sinceText: (n: number, m: number) => `${n === 1 ? '1 step has' : `${n} steps have`} news from the last ${m < 90 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`}.`,
  news: { added: 'New step', scene: 'New drawing', result: 'New result', state: '' },
  doubts: { idle: 'Paused', left: 'Waiting for a check', parts: 'All parts done', answered: 'You answered', stopped: 'Stopped', quiet: 'No news' } as Record<string, string>, quietFor: (m: number) => `No news for ${m} min`,
  rename: 'Rename', arrange: 'Arrange', arranging: 'Drag a step where you want it, or select it and press the arrow keys.', finish: 'Done', noRoom: 'There is no room there', newJourney: 'New journey', loose: 'Other steps',
  overview: 'Overview', presentation: 'Presentation', timeline: 'Timeline', agents: 'Agents',
  journey: 'Journey', journeys: 'Journeys', nextJourney: 'Next journey', prevJourney: 'Previous journey',
  boards: 'Boards', example: 'Example', live: 'Live', notLive: 'Not live', hold: 'Hold still', holdOn: 'Holding still', mini: 'Mini window', full: 'Full screen', restore: 'Full window',
  ofDone: (a: number, b: number) => `${a} of ${b} done`, now: 'Happening now', idle: 'Nothing is running right now', fit: 'See everything',
  explain: 'Explain this', explaining: 'A scene is on its way', openScene: 'Look inside', back: 'Back', close: 'Close',
  comment: 'Say something about this…', add: 'Add comment', reply: 'Reply', send: (n: number) => (n === 1 ? 'Send 1 message' : `Send ${n} messages`), waitsPause: 'Reaches Claude at its next pause', waitsSend: 'Claude is resting. Sending starts new work.', notLiveHint: 'This board is not live, so messages wait here.',
  skip: 'Skip', addAfter: 'Add a step after', moveStep: 'Move', change: 'Ask for a change', pause: 'Pause', resume: 'Resume', whatAdd: 'What should happen after this step?', whereMove: 'Where should this step go?', whatChange: 'What should be different?',
  sent: 'Sent', queued: 'Waiting', seen: 'Seen', done: 'Done', needsYou: 'Claude needs you', approve: 'Approve and start', other: 'Something else…', answer: 'Answer',
  play: 'Play', stopPlay: 'Stop', next: 'Next', prev: 'Previous', follow: 'Follow live', following: 'Following live', more: 'More', less: 'Less',
  emptyTitle: 'Setting the scene', emptyText: 'Claude is planning. The board appears here as soon as there is something to show.', noBoards: 'No boards yet', noBoardsText: 'Type /diorama in Claude to make the first one.',
  undo: 'Undo', key: 'Key', step: 'Step', of: 'of', noTimes: 'Times appear here once work starts.', noAgents: 'Agents appear here when Claude shares out the work.', actions: 'uses', before: 'Before', after: 'After',
  kinds: { explain: 'Note', tip: 'Tip', warning: 'Watch out', why: 'Why' },
  states: { planned: 'Planned', working: 'Working', waiting: 'Waiting for you', blocked: 'Blocked', done: 'Done', failed: 'Failed', skipped: 'Skipped' } as Record<NodeState, string>,
}
const pt: typeof en = {
  lang: 'pt',
  replay: 'Replay', beginning: 'Antes de começar', backToNow: 'Voltar ao agora', watchIt: 'Ver acontecer', andMore: n => `e mais ${n}`,
  sinceTitle: 'Desde a sua última visita', sinceText: (n, m) => `${n === 1 ? '1 etapa tem' : `${n} etapas têm`} novidades ${m < 90 ? `dos últimos ${m} min` : m < 2880 ? `das últimas ${Math.round(m / 60)} horas` : `dos últimos ${Math.round(m / 1440)} dias`}.`,
  news: { added: 'Etapa nova', scene: 'Desenho novo', result: 'Resultado novo', state: '' },
  doubts: { idle: 'Em pausa', left: 'Falta conferir', parts: 'Todas as partes prontas', answered: 'Você respondeu', stopped: 'Parado', quiet: 'Sem notícias' }, quietFor: m => `Sem notícias há ${m} min`,
  rename: 'Renomear', arrange: 'Organizar', arranging: 'Arraste uma etapa para onde quiser, ou selecione-a e use as setas.', finish: 'Pronto', noRoom: 'Não há espaço ali', newJourney: 'Nova jornada', loose: 'Outras etapas',
  overview: 'Visão geral', presentation: 'Apresentação', timeline: 'Linha do tempo', agents: 'Agentes',
  journey: 'Jornada', journeys: 'Jornadas', nextJourney: 'Próxima jornada', prevJourney: 'Jornada anterior',
  boards: 'Quadros', example: 'Exemplo', live: 'Ao vivo', notLive: 'Inativo', hold: 'Manter quieto', holdOn: 'Quieto', mini: 'Janela pequena', full: 'Tela cheia', restore: 'Janela inteira',
  ofDone: (a, b) => `${a} de ${b} concluídos`, now: 'Acontecendo agora', idle: 'Nada em andamento agora', fit: 'Ver tudo',
  explain: 'Explicar isto', explaining: 'Uma cena está a caminho', openScene: 'Ver por dentro', back: 'Voltar', close: 'Fechar',
  comment: 'Diga algo sobre isto…', add: 'Comentar', reply: 'Responder', send: n => (n === 1 ? 'Enviar 1 mensagem' : `Enviar ${n} mensagens`), waitsPause: 'Chega ao Claude na próxima pausa', waitsSend: 'O Claude está parado. Enviar inicia novo trabalho.', notLiveHint: 'Este quadro não está ao vivo; as mensagens esperam aqui.',
  skip: 'Pular', addAfter: 'Adicionar etapa depois', moveStep: 'Mover', change: 'Pedir mudança', pause: 'Pausar', resume: 'Retomar', whatAdd: 'O que deve acontecer depois desta etapa?', whereMove: 'Para onde vai esta etapa?', whatChange: 'O que deve ser diferente?',
  sent: 'Enviado', queued: 'Aguardando', seen: 'Visto', done: 'Feito', needsYou: 'O Claude precisa de você', approve: 'Aprovar e começar', other: 'Outra resposta…', answer: 'Responder',
  play: 'Reproduzir', stopPlay: 'Parar', next: 'Próximo', prev: 'Anterior', follow: 'Seguir ao vivo', following: 'Seguindo ao vivo', more: 'Mais', less: 'Menos',
  emptyTitle: 'Montando a cena', emptyText: 'O Claude está planejando. O quadro aparece aqui assim que houver algo para mostrar.', noBoards: 'Nenhum quadro ainda', noBoardsText: 'Digite /diorama no Claude para criar o primeiro.',
  undo: 'Desfazer', key: 'Legenda', step: 'Etapa', of: 'de', noTimes: 'Os tempos aparecem quando o trabalho começar.', noAgents: 'Os agentes aparecem quando o Claude dividir o trabalho.', actions: 'usos', before: 'Antes', after: 'Depois',
  kinds: { explain: 'Nota', tip: 'Dica', warning: 'Atenção', why: 'Por quê' },
  states: { planned: 'Planejado', working: 'Em andamento', waiting: 'Esperando você', blocked: 'Bloqueado', done: 'Concluído', failed: 'Falhou', skipped: 'Pulado' },
}
export const STRINGS = { en, pt }
export const Words = createContext(en)
export const useWords = () => useContext(Words)
