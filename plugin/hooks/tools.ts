/** The tools the agent draws with. They stay behind ToolSearch, and are only there once the user has typed `/diorama`. */
const any = { type: 'object', additionalProperties: true } as const
const list = (description: string) => ({ type: 'array', description, items: any })
const text = (description: string) => ({ type: 'string', description })

export const TOOLS = [
  {
    name: 'board', title: 'Draw the board',
    description: 'Creates or changes the Diorama board: its plan (journeys, nodes, edges, loops, tracks), its look, its presentation (story) and notes. Send only what is new or different: items with a known `id` are merged, `{ id, remove: true }` deletes one. Main agent only. Read the Diorama guide first.',
    inputSchema: { type: 'object', properties: { title: text('Short name of the work.'), goal: text('One sentence.'), look: { ...any, description: 'The look made for this task: see guide/look.md.' }, journeys: list('{ id, title }: each has its own page and presentation. Removing one removes its steps.'), journey: text('The id of the journey this call is about: new nodes and stops go there.'), tracks: list('{ id, title, color }'), nodes: list('{ id, title, type, state, text, journey, track, at: { col, row }, items, scene, results, due: "2027-01-15", rejected: [{ title, why }], picture: "<svg …>" }'), edges: list('{ from, to, track, label }'), loops: list('Steps that repeat, drawn as a ring; never a line back: { id, title, steps: [node ids in order], until, times, every, gap: "1d", next, last, word, at, past, art, spin }'), story: list('The presentation, in order: { id, title, say, chapter, node, loop, scene, step, frame }. Replaces the old one of the same journey.'), notes: list('{ id, on, kind: explain|tip|warning|why, text, more }'), views: { type: 'array', items: { type: 'string', enum: ['timeline', 'agents'] } } } },
  },
  {
    name: 'update', title: 'Report progress', isConcurrencySafe: true,
    description: 'Reports progress on Diorama steps in a few words. Any agent may use it for its own step. Also settles what the user wrote on the board.',
    inputSchema: { type: 'object', properties: { updates: list('{ node, state: planned|working|waiting|blocked|done|failed|skipped, progress: 0-1, now, done: [item texts], note, kind, results: [{ title, picture | before + after | file }] with full paths }'), rounds: list('A round of a loop is over: { loop, score, result, why, ok, done: true when the goal is met, next }. Its steps go back to planned. With `round: n` it adds to an earlier one.'), feedback: list('{ id, reply }: a comment you have acted on') } },
  },
  {
    name: 'scene', title: 'Add a scene', isConcurrencySafe: true,
    description: 'Adds or replaces a scene: the animated explanation inside a step. Checked as soon as it is drawn; the answer lists what to fix. See guide/scenes.md for each kind.',
    inputSchema: { type: 'object', properties: { node: text('The step it opens from.'), scene: { ...any, description: '{ id, kind: map|flow|sequence|tree|compare|timeline|mockup|chart|handmade, title, text, steps, … }' } }, required: ['scene'] },
  },
  {
    name: 'ask', title: 'Ask on the board',
    description: 'Shows the user a question or an approval on the board. The answer arrives as a message from them. Main agent only.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['question', 'approval'] }, question: text('One plain question.'), options: { type: 'array', items: { type: 'string' }, description: 'Up to four short answers.' }, node: text('The step it is about.') }, required: ['question'] },
  },
  {
    name: 'window', title: 'Change the window',
    description: 'Full control of the Diorama window: its size, place, screen, transparency, interface, camera and presentation. Set `asked: true` only when the user asked for this change. Main agent only.',
    inputSchema: { type: 'object', properties: { asked: { type: 'boolean' }, size: { ...any, description: '{ width, height }' }, place: { description: 'left, right, center or { x, y }' }, screen: { type: 'number', description: 'Which screen: 1 is the first.' }, fullscreen: { type: 'boolean' }, onTop: { type: 'boolean' }, opacity: { type: 'number' }, mini: { type: 'boolean' }, view: text('overview, presentation, atlas, timeline, agents, calendar or decisions'), go: { ...any, description: '{ journey }, { node }, { loop }, { scene, step } or { fit: true }' }, stop: text('A story stop to show.'), play: { type: 'boolean' }, highlight: { type: 'array', items: { type: 'string' } }, css: text('A stylesheet over the whole interface.'), panels: list('{ title, html, side: left|right|bottom, size }: your own sealed panels'), hide: { type: 'array', items: { type: 'string', enum: ['progress', 'minimap', 'legend'] } }, say: text('A short line shown to the user.'), reset: { type: 'boolean' } } },
  },
  {
    name: 'look', title: 'Look at the board', isConcurrencySafe: true,
    description: 'Checks how the board or one scene really looks: cut text, overlaps, contrast, script errors. `picture: true` also returns an image, which costs more.',
    inputSchema: { type: 'object', properties: { journey: text('A journey id. Left out, all are checked.'), scene: text('A scene id.'), view: text('A view.'), picture: { type: 'boolean' } } },
  },
] as const

export const SCENE_MAKER = {
  description: 'Draws one Diorama scene: the animated explanation inside a step of the board. Use it in the background for scenes that would slow the main work.',
  prompt: (guide: string) => `You draw one scene for a Diorama board, so that someone who knows little about the subject understands it.\n\nRead ${guide}/scenes.md first, and ${guide}/look.md if you make a handmade scene. Read the project files you need: the scene shows what is really there, never an invented example. Then load the tools with ToolSearch ("select:mcp__diorama__scene,mcp__diorama__look"), send the scene, and fix what the check reports. After two failed tries with a handmade scene, use a ready-made kind. Change no project files. Answer with one line: the scene's id and what it shows.`,
}
