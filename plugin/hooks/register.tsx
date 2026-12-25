import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import type { LinkFile, Reply, SessionEvent } from '../types'
import { ask, parseLine, readLink } from './link'
import { SCENE_MAKER, TOOLS } from './tools'
import { agentFrom, nowFrom } from './words'

type Engine = EngineInterface
const BATCH_MS = 150
/** A stream may live ten minutes; it is opened again before that. */
const STREAM_MS = 9 * 60_000

const hasBoard = atom({ plugin: 'diorama', key: 'hasBoard' } as const, false)
const isOpening = atom({ plugin: 'diorama', key: 'isOpening' } as const, false)

/** This session's side of the link. Nothing here runs, and nothing is sent, until the user has typed `/diorama` or `/diorama-3d`. */
const my = {
  session: '', on: false, link: null as LinkFile | null, gen: 0,
  queue: [] as SessionEvent[], timer: undefined as { cancel: () => void } | undefined,
  /** Whether the main agent is in the middle of a turn. */
  busy: false, agents: new Set<string>(), offered: false,
  /** What the user asked for while the window's runtime was missing. */
  waiting: undefined as { task: string; deep: boolean } | undefined,
  /** Claude was told that the window is closed; `back` once the user has opened it again and Claude does not know yet. */
  closed: false, back: false,
  /** Where the app has a line under the message box: the button stands there, and not above the box. */
  under: new Set<string>(),
  /** What the window wants Claude to know: the user's own changes, and steps that look out of date. */
  remind: '',
}
function keep(answer: Record<string, unknown> | null): boolean {
  if (typeof answer?.remind === 'string') my.remind = [my.remind, answer.remind.slice(0, 6000)].filter(Boolean).join('\n\n')
  return !!answer
}
const takeReminder = (): string[] => { const r = my.remind; my.remind = ''; return r ? [r] : [] }

// --- the window ------------------------------------------------------------------------------------------------------

/** The window if it answers. A link file left by one that crashed does not count. */
async function reach($: Engine): Promise<LinkFile | null> {
  const link = await readLink($)
  const hello = link && (await ask($, link, `/v1/hello?session=${encodeURIComponent(my.session)}`))
  return hello?.version === 1 ? link : null
}

const launcher = ($: Engine, ...args: string[]) => $.process.run(['node', `${$.plugin.root}/launch.mjs`, ...args], { timeoutMs: args.length ? 540_000 : 15_000 })

type Opened = { link: LinkFile } | { problem: 'missing' | 'no-node' | 'no-window' }
async function openWindow($: Engine): Promise<Opened> {
  const running = await reach($)
  if (running) return { link: running }
  let code: number | null
  try { code = (await launcher($)).exitCode } catch { return { problem: 'no-node' } }
  if (code === 3) return { problem: 'missing' }
  if (code !== 0) return { problem: 'no-window' }
  for (let i = 0; i < 60; i++) {
    await $.clock.sleep(250)
    const link = await reach($)
    if (link) return { link }
  }
  return { problem: 'no-window' }
}

const PROBLEMS = {
  missing: [
    'Diorama draws its window with Electron, which is not on this computer yet.',
    '',
    'Setting it up downloads Electron 45.7.0 from the npm registry and GitHub, once: about 120 MB to download and 360 MB on disk, in the `.diorama` folder of your home folder. Nothing else on the computer changes.',
    '',
    'To go ahead, type `/diorama install`. What you asked for starts by itself when it is ready.',
  ].join('\n'),
  'no-node': 'Diorama needs Node.js to start its window, and `node` was not found. Install it from nodejs.org, then type `/diorama` again.',
  'no-window': 'The Diorama window did not open. Type `/diorama` to try again.',
}

// --- live events: these cost no tokens ---------------------------------------------------------------------------------

function tell($: Engine, event: SessionEvent): void {
  if (!my.on) return
  my.queue.push(event)
  my.timer ??= $.clock.after(BATCH_MS, () => { my.timer = undefined; void flush($).catch(() => undefined) })
}
async function flush($: Engine): Promise<void> {
  const events = my.queue.splice(0)
  if (!events.length) return
  if (my.link && keep(await ask($, my.link, '/v1/events', { session: my.session, events }))) return
  // The window was closed, or closed and opened again on another port.
  my.link = await reach($)
  if (my.link) { keep(await ask($, my.link, '/v1/events', { session: my.session, events })); void listen($).catch(() => undefined) }
}

// --- what the user says on the board ---------------------------------------------------------------------------------

async function deliver($: Engine, line: string): Promise<void> {
  const said = parseLine(line)
  if (!said) return
  // The user pressed Send, Approve or Pause in the window: these are their own words, so they arrive as theirs.
  await $.prompt.submit(said.now && my.busy ? { text: said.text, asUser: true, wait: false } : { text: said.text, asUser: true })
}

async function listen($: Engine): Promise<void> {
  const gen = ++my.gen
  while (gen === my.gen && my.link) {
    const { port, token } = my.link
    let carry = ''
    try {
      for await (const piece of $.http.stream(`http://127.0.0.1:${port}/v1/listen?session=${encodeURIComponent(my.session)}`, { headers: { authorization: `Bearer ${token}` }, timeoutMs: STREAM_MS })) {
        if (gen !== my.gen) return
        carry += piece.text ?? ''
        for (let i; (i = carry.indexOf('\n')) >= 0;) {
          const line = carry.slice(0, i)
          carry = carry.slice(i + 1)
          // Not awaited: a message that waits for the turn to end must not hold back the next one.
          if (line.trim()) void deliver($, line).catch(() => undefined)
        }
      }
    } catch { /* ended like any other stream */ }
    if (gen !== my.gen) return
    await $.clock.sleep(1000)
    if (gen !== my.gen) return
    my.link = await reach($)
  }
}

// --- joining ---------------------------------------------------------------------------------------------------------

async function join($: Engine, link: LinkFile): Promise<void> {
  my.link = link
  my.on = true
  if (!my.offered) {
    my.offered = true
    for (const tool of TOOLS) await $.tool.register({ ...tool, isDeferred: true })
    const guide = `${$.plugin.root}/guide`
    await $.agent.register({ name: 'scene-maker', description: SCENE_MAKER.description, prompt: SCENE_MAKER.prompt(guide), tools: ['Read', 'Grep', 'Glob', 'ToolSearch', 'mcp__diorama__scene', 'mcp__diorama__look'] }).catch(() => undefined)
  }
  void listen($).catch(() => undefined)
}

/** From now on the chat has a button that opens the board. */
async function keepButton($: Engine): Promise<void> {
  if (!(await read($, hasBoard))) await update($, hasBoard, () => true, { lasts: 'transcript' })
}
/** The button in the chat: the window comes back with this conversation's board, or to the front if it is open. */
async function reopen($: Engine): Promise<void> {
  if (await read($, isOpening)) return
  await update($, isOpening, () => true)
  try {
    const opened = await openWindow($)
    if ('problem' in opened) return void $.ui.toast(opened.problem === 'missing' ? 'The Diorama window is not set up on this computer. Type /diorama install.' : PROBLEMS[opened.problem].replaceAll('`', ''))
    await ask($, opened.link, '/v1/open', { session: my.session, fresh: false })
    await join($, opened.link)
    if (my.closed) { my.closed = false; my.back = true }
  } finally { await update($, isOpening, () => false) }
}

const NAMES = TOOLS.map(t => `mcp__diorama__${t.name}`).join(',')
/** Which way the map is seen: flat by itself, at an angle when the user typed `/diorama-3d`. */
const FLAT = ' Draw the map flat: no `tilt` and no blocks, unless my own words ask for perspective.'
const DEEP = ' I want the map in perspective: read "Seen at an angle" in look.md, and take `tilt: true` with drawings that stand on the ground, or `node: "block"` when the parts are the point.'
export const TURN = (root: string): string => `Show this board in perspective.\n\nRead "Seen at an angle" in ${root}/guide/look.md, then change only its look with one \`board\` call, and draw its pictures and ground again for that angle. Keep every step, state, line, note and scene as it is. Do not stop the work: carry on with it afterwards.`
export function promptFor(task: string, root: string, looks: readonly string[] = [], deep = false): string {
  const start = `Read ${root}/guide/GUIDE.md, then load the board's tools with ToolSearch: "select:${NAMES}".${looks.length ? ` I have saved these looks: ${looks.map(l => `"${l}"`).join(', ')}. Use one only if I ask for it or it plainly suits this task.` : ''}${deep ? DEEP : FLAT}`
  return task
    ? `Show this work as a Diorama board, plan first.\n\nThe task: ${task}\n\n${start} The Diorama window is already open and empty. Look at what you need to plan well, then draw the plan and its look, add about three scenes that explain it, open the presentation, and ask me to approve it with \`ask\` (\`kind: "approval"\`). Do not start the work before I approve.`
    : `Turn the work we are doing in this conversation into a Diorama board.\n\n${start} The Diorama window is already open and empty. Draw what is done, what is happening now and what is left, with a look made for this task. Do not stop the work: carry on with it afterwards and keep the board up to date.`
}

async function begin($: Engine, task: string, deep: boolean): Promise<{ text: string }> {
  const opened = await openWindow($)
  if ('problem' in opened) {
    if (opened.problem === 'missing') my.waiting = { task, deep }
    return { text: PROBLEMS[opened.problem] }
  }
  const hello = await ask($, opened.link, `/v1/hello?session=${encodeURIComponent(my.session)}`)
  const again = !task && hello?.board === true
  const shown = await ask($, opened.link, '/v1/open', { session: my.session, title: task.slice(0, 90), fresh: !!task })
  const looks = Array.isArray(shown?.looks) ? shown.looks.filter((l): l is string => typeof l === 'string').slice(0, 12).map(l => l.replace(/["\n\r]/g, ' ').slice(0, 40)) : []
  await join($, opened.link)
  if (again) await keepButton($)
  if (again && (!deep || hello?.deep === true)) return { text: deep ? 'The board is open, in perspective.' : 'The board is open.' }
  const text = again ? TURN($.plugin.root) : promptFor(task, $.plugin.root, looks, deep), typed = deep ? '/diorama-3d' : '/diorama'
  try {
    await $.prompt.submit({ text, asUser: true, consent: `Typed ${typed} ${task}`.trim().slice(0, 4000) })
  } catch {
    // A command that was not typed (a script ran it) may only ask once it has returned.
    $.clock.after(50, () => { void $.prompt.submit({ text, asUser: true }).catch(() => undefined) })
  }
  if (again) return { text: 'Diorama is open. Claude is drawing the board in perspective.' }
  return { text: task ? 'Diorama is open. Claude is drawing the plan.' : 'Diorama is open. Claude is drawing the work so far.' }
}

async function typed($: Engine, args: unknown, deep: boolean): Promise<{ text: string }> {
  const said = String(args ?? '').trim()
  if (said !== 'install') return begin($, said, deep)
  $.ui.status('Diorama: setting up the window…')
  try {
    const r = await launcher($, 'install')
    if (r.exitCode !== 0) return { text: `The window could not be set up.\n\n${(r.stderr || r.stdout).trim().slice(-500)}` }
  } catch (err) {
    return { text: /ENOENT|not found/i.test(String(err)) ? PROBLEMS['no-node'] : `The window could not be set up: ${String(err).slice(0, 300)}` }
  } finally { $.ui.status(undefined) }
  if (my.waiting === undefined) return { text: 'Diorama is ready. Type `/diorama` and what you want to do.' }
  const { task, deep: was } = my.waiting
  my.waiting = undefined
  return begin($, task, was)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    my.session = await $.session.id()
    await $.command.register({ name: 'diorama', description: 'Show the work as a living board: /diorama <task> plans it first, /diorama shows what is happening now' })
    await $.command.register({ name: 'diorama-3d', description: 'The same board in perspective: /diorama-3d <task> plans it first, /diorama-3d turns the board you have' })
    // A session that already had a board, resumed: it joins again by itself, if the window is open.
    const link = await readLink($)
    const hello = link && (await ask($, link, `/v1/hello?session=${encodeURIComponent(my.session)}`, undefined, 800))
    if (link && hello?.board === true) { await join($, link); await keepButton($) }
    return r
  })

  on('command.run', { command: 'diorama' }, ($, e) => typed($, e.args, false))
  on('command.run', { command: 'diorama-3d' }, ($, e) => typed($, e.args, true))

  on('tool.run', { tool: /^mcp__diorama__/ }, async ($, e) => {
    const { tool, tool_use_id: _id, agentId, ...rest } = e as unknown as Record<string, unknown> & { tool: string; agentId?: string }
    const known = TOOLS.find(t => `mcp__diorama__${t.name}` === tool)
    if (!known) return { deny: `There is no ${tool}.` }
    // Only what the tool takes goes to the window.
    const input = Object.fromEntries(Object.entries(rest).filter(([k]) => k in known.inputSchema.properties))
    const body = { session: my.session, tool: known.name, input, ...(agentId ? { agent: agentId } : {}) }
    // What happened before this call is on the board before its answer is.
    my.timer?.cancel(); my.timer = undefined
    await flush($)
    let reply = my.link && ((await ask($, my.link, '/v1/call', body, 40_000)) as Reply | null)
    if (!reply) {
      const link = await reach($)
      if (link) { my.link = link; void listen($).catch(() => undefined); reply = (await ask($, link, '/v1/call', body, 40_000)) as Reply | null }
    }
    if (!reply) {
      my.closed = true
      return { result: 'The user closed the Diorama window. Carry on with the work without the board, and do not call these tools again until you are told that they opened it again.' }
    }
    if (known.name === 'board' && !reply.isError) await keepButton($)
    const words = String(reply.text ?? '')
    if (!reply.image) return { result: words, ...(reply.isError ? { isError: true } : {}) }
    return { result: words, content: [{ type: 'text', text: words }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: reply.image } }] }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.view.agentId !== undefined || !(await read($, hasBoard))) return next(e)
    // Only where there is no line under the message box to stand in.
    if (my.under.has(e.surface)) return next(e)
    const { Box, Button } = $.ui.resolve(e)
    return <Box><Button key="open-board" plain dimColor label={(await read($, isOpening)) ? 'Opening Diorama…' : 'Open Diorama'} onPress={() => reopen($)} /></Box>
  })
  // A few quiet words under the message box, after what the app writes there itself.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    // The terminal's own line stays as it is: a button there could not be reached with the keys.
    if (e.surface === 'terminal') return next(e)
    if (!my.under.has(e.surface)) { my.under.add(e.surface); $.ui.invalidate('ui.render') }
    if (!(await read($, hasBoard))) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e), label = (await read($, isOpening)) ? 'Opening Diorama…' : 'Open Diorama'
    return <Box gap={1}>{await next(e)}<Button key="open-board" plain label={label} onPress={() => reopen($)}><Box key="open-words"><Text dimColor size="footnote" hover={{ underline: true }}>{label}</Text></Box></Button></Box>
  })
  on('prompt.submit', async ($, e, next) => {
    if (my.on && my.link) keep(await ask($, my.link, '/v1/events', { session: my.session, events: [] }, 800))
    const extra = takeReminder()
    if (!my.back) return next(extra.length ? { ...e, context: [...(e.context ?? []), ...extra] } : e)
    my.back = false
    return next({ ...e, context: [...(e.context ?? []), ...extra, 'The user opened the Diorama window again. Bring its board up to date with `update`, and keep it so while you work.'] })
  })

  // A long turn that forgets the board is reminded with the answer of its next tool, not with a message of its own.
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    if (!my.remind || r.deny !== undefined || (e as { agentId?: string }).agentId !== undefined) return r
    return { ...r, context: [...(r.context ?? []), ...takeReminder()] } as typeof r
  })
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) { my.busy = true; tell($, { kind: 'busy', on: true }) }
    return next(e)
  })
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) { my.busy = false; tell($, { kind: 'busy', on: false }) }
    else if (my.agents.delete(e.agentId)) tell($, { kind: 'agent.end', id: e.agentId, ok: e.reason === 'answer' })
    return r
  })
  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    if (my.on && r.agentId) {
      my.agents.add(r.agentId)
      tell($, { kind: 'agent.start', id: r.agentId, type: e.subagentType, ...agentFrom(e.description) })
    }
    return r
  })
  on('session.append', async ($, e, next) => {
    const r = await next(e)
    if (!my.on || e.message.type !== 'assistant' || !Array.isArray(e.message.content)) return r
    for (const b of e.message.content as { type: string; name?: unknown; input?: unknown }[]) {
      const now = b.type === 'tool_use' && typeof b.name === 'string' ? nowFrom(b.name, b.input) : null
      if (now) tell($, e.agentId ? { kind: 'agent.now', id: e.agentId, now } : { kind: 'main.now', now })
    }
    return r
  })
  on('session.end', async ($, e, next) => {
    if (my.on) {
      my.timer?.cancel(); my.timer = undefined
      my.queue.push({ kind: 'ended' })
      await flush($)
    }
    my.gen++; my.on = false; my.busy = false; my.link = null; my.agents.clear()
    const r = await next(e)
    if (e.reason === 'clear') my.session = await $.session.id()
    return r
  })
}
