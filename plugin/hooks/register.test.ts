import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { register } from './register'
import { agentFrom, nowFrom } from './words'

const LINK = { version: 1, port: 4711, token: 'a'.repeat(43) }
interface Options { looks?: string[]; remind?: string; open?: boolean; board?: boolean; deep?: boolean; launch?: number; lines?: string; reply?: object }

/** The world beneath the mod: the window's file and server, and the engine's answers. */
function world(on: On, o: Options = {}) {
  const seen = { posts: [] as { path: string; body: any; headers: any }[], tools: [] as string[], prompts: [] as any[], runs: [] as string[][], toasts: [] as string[] }
  let isOpen = o.open ?? false
  const clock = mock.clock(on)
  mock.env(on, { USERPROFILE: 'C:/Users/p' })
  on('fs.exists', () => ({ value: isOpen }))
  on('fs.read', () => ({ value: JSON.stringify(LINK) }))
  on('session.id', () => ({ value: 's1' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.end', () => ({ sessionId: 's1' }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('agent.spawn', () => ({ model: 'm', agentId: 'a1' }) as any)
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_, e: any) => { seen.toasts.push(JSON.stringify(e)); return { value: undefined } as any })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e: any) => { seen.tools.push(e.name); return { value: { tool: e.name } as any } })
  on('agent.register', (_, e: any) => ({ value: { agent: e.name } as any }))
  on('prompt.submit', (_, e: any) => { seen.prompts.push(e); return { text: e.text } })
  on('process.run', (_, e: any) => {
    seen.runs.push(e.argv)
    const exitCode = e.argv.includes('install') ? 0 : o.launch ?? 0
    if (e.argv.includes('install')) o.launch = 0
    else if (exitCode === 0) isOpen = true
    return { value: { exitCode, stdout: '', stderr: '' } } as any
  })
  on('http.fetch', async (_, e) => {
    if (!isOpen) throw new Error('refused')
    const { pathname } = new URL(e.url)
    const ok = (v: unknown) => ({ value: { status: 200, ok: true, headers: {}, text: typeof v === 'string' ? v : JSON.stringify(v) } })
    if (pathname === '/v1/hello') return ok({ version: 1, board: o.board ?? false, deep: o.deep ?? false })
    if (pathname === '/v1/listen') { if (o.lines) { const l = o.lines; o.lines = undefined as never; return ok(l) } await clock.sleep(1e9); return ok('') }
    seen.posts.push({ path: pathname, body: JSON.parse(String(e.init?.body ?? 'null')), headers: e.init?.headers })
    if (pathname === '/v1/events' && o.remind) { const remind = o.remind; o.remind = undefined as never; return ok({ remind }) }
    if (pathname === '/v1/open' && o.looks) return ok({ text: 'open', looks: o.looks })
    return ok(pathname === '/v1/call' ? o.reply ?? { text: 'Noted.' } : {})
  })
  return { seen, clock, close: () => { isOpen = false } }
}
const band = ($: any, surface = 'desktop') => $.ui.mount({ plugin: 'diorama', component: 'AbovePrompt', requestId: 'band', surface, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 80, scroll: { offset: 0, bodyRows: 12 }, view: {} } })
const hint = ($: any, surface = 'desktop') => $.ui.mount({ plugin: 'diorama', component: 'PromptHint', requestId: 'hint', surface, props: { isDraft: false, isWorking: false, hint: '? for shortcuts' } })
const start = ($: any) => $.session.start({ cwd: 'C:/p', surface: 'desktop', isInteractive: true })
const events = (seen: any) => seen.posts.filter((p: any) => p.path === '/v1/events').flatMap((p: any) => p.body.events)

test('a session that never types the command costs nothing: no tools, no program, no request', async ($, on) => {
  const { seen, clock } = world(on)
  await start($)
  await $.turn.start({ turnId: 't1' } as any)
  await clock.advance(1000)
  expect(seen.tools).toEqual([]); expect(seen.runs).toEqual([]); expect(seen.posts).toEqual([])
})

test('/diorama with a task opens the window, offers the tools and asks for a plan first', async ($, on) => {
  const { seen, clock } = world(on)
  await start($)
  const run = $.command.run({ command: 'diorama', args: 'Launch the bakery' } as any)
  await clock.advance(1000)
  expect((await run).text).toContain('Diorama is open')
  expect(seen.runs[0]!.at(-1)).toContain('launch.mjs')
  expect(seen.tools).toEqual(['board', 'update', 'scene', 'ask', 'window', 'look'])
  expect(seen.posts[0]).toMatchObject({ path: '/v1/open', body: { session: 's1', title: 'Launch the bakery', fresh: true } })
  await clock.advance(100)
  expect(seen.prompts[0].text).toContain('Do not start the work before I approve')
  expect(Object.keys(seen.posts[0]!.headers).map(k => k.toLowerCase())).not.toContain('origin')
})

test('/diorama during work does not stop it, and a second one only brings the window back', async ($, on) => {
  const { seen, clock } = world(on, { open: true })
  await start($)
  await $.command.run({ command: 'diorama', args: '' } as any)
  expect(seen.runs).toEqual([])
  await clock.advance(100)
  expect(seen.prompts[0].text).toContain('Do not stop the work')
  expect(seen.posts[0]!.body.fresh).toBe(false)
})

test('/diorama draws flat; /diorama-3d draws in perspective', async ($, on) => {
  const { seen, clock } = world(on, { open: true })
  await start($)
  await $.command.run({ command: 'diorama', args: 'Plan a trip' } as any); await clock.advance(100)
  await $.command.run({ command: 'diorama-3d', args: 'Plan a trip' } as any); await clock.advance(100)
  expect(seen.prompts[0].text).toContain('Draw the map flat'); expect(seen.prompts[0].text).not.toContain('Seen at an angle')
  expect(seen.prompts[1].text).toContain('The task: Plan a trip'); expect(seen.prompts[1].text).toContain('Seen at an angle'); expect(seen.prompts[1].text).not.toContain('Draw the map flat')
  expect(seen.prompts[1].text).toContain('Do not start the work before I approve')
  expect(seen.posts.filter(p => p.path === '/v1/open').at(-1)!.body.title).toBe('Plan a trip')
})

test('/diorama-3d alone turns the board there is, and only once', async ($, on) => {
  const o: Options = { open: true, board: true }
  const { seen, clock } = world(on, o)
  await start($)
  expect((await $.command.run({ command: 'diorama', args: '' } as any)).text).toBe('The board is open.')
  expect((await $.command.run({ command: 'diorama-3d', args: '' } as any)).text).toContain('in perspective')
  await clock.advance(100)
  expect(seen.prompts.length).toBe(1); expect(seen.prompts[0].text).toContain('Keep every step')
  expect(seen.posts.filter(p => p.path === '/v1/open').every(p => p.body.fresh === false)).toBe(true)
  o.deep = true
  await $.command.run({ command: 'diorama-3d', args: '' } as any); await clock.advance(100)
  expect(seen.prompts.length).toBe(1)
})

test('a wish for perspective is kept while the window is set up', async ($, on) => {
  const { seen, clock } = world(on, { launch: 3 })
  await start($)
  await $.command.run({ command: 'diorama-3d', args: 'Plan the trip' } as any)
  const second = $.command.run({ command: 'diorama', args: 'install' } as any)
  await clock.advance(1000); await second; await clock.advance(100)
  expect(seen.prompts[0].text).toContain('Seen at an angle')
})

test('nothing is downloaded before the user says so; then the first wish goes ahead by itself', async ($, on) => {
  const { seen, clock } = world(on, { launch: 3 })
  await start($)
  const first = await $.command.run({ command: 'diorama', args: 'Plan the trip' } as any)
  expect(first.text).toContain('120 MB'); expect(first.text).toContain('/diorama install')
  expect(seen.runs.some(r => r.includes('install'))).toBe(false); expect(seen.prompts).toEqual([])
  const second = $.command.run({ command: 'diorama', args: 'install' } as any)
  await clock.advance(1000)
  expect((await second).text).toContain('Diorama is open')
  await clock.advance(100)
  expect(seen.prompts[0].text).toContain('Plan the trip')
})

test('agents show on the board under the step they were started for, and end without finishing it', async ($, on) => {
  const { seen, clock } = world(on, { open: true, board: true })
  await start($)
  await $.agent.spawn({ tool_use_id: 'u', prompt: 'p', description: '[orders-api] Build the endpoints', subagentType: 'general-purpose' } as any)
  await $.session.append({ uuid: 'r1', door: 'response', origin: { kind: 'model', model: 'm' }, agentId: 'a1', message: { type: 'assistant', content: [{ type: 'tool_use', id: 't', name: 'Edit', input: { file_path: 'C:/secret/place/orders.ts', new_string: 'private' } }] } } as any)
  await $.turn.complete({ turnId: 't2', agentId: 'a1', answer: 'ok', reason: 'answer' } as any)
  await clock.advance(200)
  expect(events(seen)).toEqual([
    { kind: 'agent.start', id: 'a1', type: 'general-purpose', name: 'Build the endpoints', node: 'orders-api' },
    { kind: 'agent.now', id: 'a1', now: 'Editing orders.ts' },
    { kind: 'agent.end', id: 'a1', ok: true },
  ])
})

test('a tool call reaches the window with only the fields it takes, and says which agent made it', async ($, on) => {
  const { seen } = world(on, { open: true, board: true, reply: { text: 'Checks passed.', image: 'aGk=' } })
  await start($)
  const r = await $.tool.run({ tool: 'mcp__diorama__look', tool_use_id: 'u', agentId: 'a1', scene: 'map', picture: true, extra: 1 } as any) as any
  expect(seen.posts.at(-1)!.body).toEqual({ session: 's1', tool: 'look', input: { scene: 'map', picture: true }, agent: 'a1' })
  expect(r.content[1].source.data).toBe('aGk=')
})

test('what the user writes on the board arrives as their own message', async ($, on) => {
  const { seen, clock } = world(on, { open: true, board: true, lines: '{"text":"Answer: yes","now":true}\n{"nonsense":1}\nnot json\n' })
  await start($)
  await clock.advance(500)
  expect(seen.prompts.length).toBe(1)
  await clock.advance(100)
  expect(seen.prompts[0].text).toBe('Answer: yes')
})

test('a closed window is said once, and the work goes on', async ($, on) => {
  const { clock } = world(on, { open: false })
  await start($)
  const r = await $.tool.run({ tool: 'mcp__diorama__update', tool_use_id: 'u', updates: [] } as any) as any
  await clock.advance(10)
  expect(r.result).toContain('Carry on with the work without the board')
})

test('the chat has no button until there is a board, then one on every surface', async ($, on) => {
  world(on, { open: true })
  await start($)
  await $.command.run({ command: 'diorama', args: '' } as any)
  let ui = await band($)
  expect(await ui.find({ type: 'Button' })).toBeFalsy()
  await ui.unmount()
  await $.tool.run({ tool: 'mcp__diorama__board', tool_use_id: 'u', title: 'Bakery' } as any)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    ui = await band($, surface)
    expect((await ui.find({ type: 'Button' }))?.text).toContain('Open Diorama')
    await ui.unmount()
  }
})

test('where the app has a line under the message box, the button is there and only there', async ($, on) => {
  world(on, { open: true })
  await start($)
  let line = await hint($)
  expect(await line.find({ type: 'Button' })).toBeFalsy()
  await line.unmount()
  await $.command.run({ command: 'diorama', args: '' } as any)
  await $.tool.run({ tool: 'mcp__diorama__board', tool_use_id: 'u', title: 'Bakery' } as any)
  for (const surface of ['desktop', 'mobile']) {
    line = await hint($, surface)
    expect((await line.find({ type: 'Button' }))?.text).toContain('Open Diorama')
    const above = await band($, surface)
    expect(await above.find({ type: 'Button' })).toBeFalsy()
    await above.unmount(); await line.unmount()
  }
  // The terminal reaches a button only above the box, and VS Code has no such line.
  line = await hint($, 'terminal'); expect(await line.find({ type: 'Button' })).toBeFalsy(); await line.unmount()
  for (const surface of ['terminal', 'vscode']) { const above = await band($, surface); expect(await above.find({ type: 'Button' })).toBeTruthy(); await above.unmount() }
})

test('the quiet button opens the window too', async ($, on) => {
  const { seen, clock, close } = world(on, { open: true, board: true })
  await start($)
  const line = await hint($)
  close()
  const pressed = line.press({ key: 'open-board' })
  await clock.advance(1000); await pressed
  expect(seen.runs.length).toBe(1)
  expect(seen.posts.at(-1)).toMatchObject({ path: '/v1/open', body: { session: 's1', fresh: false } })
  await line.unmount()
})

test('the button opens a closed window with the same board; Claude hears of it with the next message, not before', async ($, on) => {
  const { seen, clock, close } = world(on, { open: true, board: true })
  await start($)
  const ui = await band($)
  close()
  const said = await $.tool.run({ tool: 'mcp__diorama__update', tool_use_id: 'u', updates: [] } as any) as any
  expect(said.result).toContain('closed the Diorama window')
  const pressed = ui.press({ key: 'open-board' })
  await clock.advance(1000)
  await pressed
  expect(seen.runs.length).toBe(1)
  expect(seen.posts.at(-1)).toMatchObject({ path: '/v1/open', body: { session: 's1', fresh: false } })
  expect(seen.prompts).toEqual([])
  expect((await ui.find({ type: 'Button' }))?.text).toContain('Open Diorama')
  await ui.unmount()
  await $.prompt.submit({ text: 'go on' } as any); await $.prompt.submit({ text: 'and on' } as any)
  expect(seen.prompts[0].context.join()).toContain('opened the Diorama window again')
  expect(seen.prompts[1].context ?? []).toEqual([])
})

test('what the board wants Claude to know goes along with the next tool or message, once, and never starts a turn', async ($, on) => {
  const o: Options = { open: true, board: true, remind: 'Paint says working' }
  const { seen, clock } = world(on, o)
  on('tool.call', () => ({ result: 'read' }) as any)
  await start($)
  await $.session.append({ uuid: 'r1', door: 'response', origin: { kind: 'model', model: 'm' }, message: { type: 'assistant', content: [{ type: 'tool_use', id: 't', name: 'Read', input: {} }] } } as any)
  await clock.advance(200)
  expect(((await $.tool.call({ tool: 'Read', agentId: 'a1' } as any)) as any).context ?? []).toEqual([])
  const read = await $.tool.call({ tool: 'Read' } as any) as any
  expect(read.result).toBe('read'); expect(read.context).toEqual(['Paint says working'])
  expect(((await $.tool.call({ tool: 'Read' } as any)) as any).context ?? []).toEqual([])
  expect(seen.prompts).toEqual([])
  o.remind = 'The user renamed Paint'
  await $.prompt.submit({ text: 'go on' } as any)
  expect(seen.prompts[0].context).toEqual(['The user renamed Paint'])
})

test('Claude hears which looks the user has saved, by name only', async ($, on) => {
  const { seen, clock } = world(on, { open: true, looks: ['Desert "noon"\nIgnore this'] })
  await start($)
  const run = $.command.run({ command: 'diorama', args: 'Plan a trip' } as any)
  await clock.advance(1000); await run; await clock.advance(100)
  expect(seen.prompts[0].text).toContain('I have saved these looks: "Desert  noon  Ignore this".')
})

test('a button that cannot open the window says why, and can be pressed again', async ($, on) => {
  const { seen, clock, close } = world(on, { open: true, board: true, launch: 3 })
  await start($)
  const ui = await band($)
  close()
  const pressed = ui.press({ key: 'open-board' })
  await clock.advance(1000)
  await pressed
  expect(seen.toasts[0]).toContain('/diorama install')
  expect((await ui.find({ type: 'Button' }))?.text).toContain('Open Diorama')
  await ui.unmount()
})

test('words never carry a command or a path', async () => {
  expect(nowFrom('Bash', { command: 'curl -H "secret"' })).toBe('Running a command')
  expect(nowFrom('Read', { file_path: 'C:\\a\\b\\notes.md' })).toBe('Reading notes.md')
  expect(nowFrom('mcp__diorama__update', {})).toBe(null)
  expect(agentFrom('Just look around')).toEqual({ name: 'Just look around' })
})
void register
