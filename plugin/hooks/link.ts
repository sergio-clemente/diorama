import type { EngineInterface } from 'claude-code'
import type { FromBoard, LinkFile } from '../types'

type Engine = EngineInterface

/** Where the window says how to reach it: `~/.diorama/link.json`, read afresh each time because the window may restart. */
export async function readLink($: Engine): Promise<LinkFile | null> {
  try {
    const base = (await $.env.get('DIORAMA_HOME')) || `${((await $.env.get('USERPROFILE')) || (await $.env.get('HOME')) || '').replace(/[\\/]+$/, '')}/.diorama`
    const file = `${base}/link.json`
    if (!(await $.fs.exists(file))) return null
    const { version, port, token } = JSON.parse(await $.fs.read(file)) as Record<string, unknown>
    if (version !== 1 || typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535 || typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) return null
    return { version, port, token }
  } catch { return null }
}

/** One request to the window: this computer only, with the secret. Null when it cannot be reached. */
export async function ask($: Engine, link: LinkFile, path: string, body?: unknown, timeoutMs = 2500): Promise<Record<string, unknown> | null> {
  try {
    const r = await $.http.fetch(`http://127.0.0.1:${link.port}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { authorization: `Bearer ${link.token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      timeoutMs,
    })
    if (!r.ok && r.status !== 400) return null
    const v: unknown = JSON.parse(r.text)
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null
  } catch { return null }
}

export function parseLine(line: string): FromBoard | null {
  try {
    const { text, now } = JSON.parse(line) as Record<string, unknown>
    return typeof text === 'string' && text.trim() ? { text: text.slice(0, 20_000), now: now === true } : null
  } catch { return null }
}
