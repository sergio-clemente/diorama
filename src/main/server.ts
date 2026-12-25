import { randomBytes, timingSafeEqual } from 'node:crypto'
import { rmSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { HOME, readJson, writeJson } from './store'

/**
 * How the plugin reaches the window: HTTP on this computer only, with a secret written to a file only this user reads.
 * `POST /v1/open`, `/v1/call`, `/v1/events`; `GET /v1/hello` and `GET /v1/listen` (one JSON line for each thing to tell the agent).
 */
export const PROTOCOL = 1
const LINK = path.join(HOME, 'link.json')
const MAX = 2 * 1024 * 1024

export interface Reply { text: string; image?: string; isError?: boolean; /** With `open`: the looks the person has saved. */ looks?: string[] }
export interface Handlers {
  open(body: Record<string, unknown>): Promise<Reply>
  call(body: Record<string, unknown>): Promise<Reply>
  /** Answers with what the agent should be reminded of, if anything. */
  events(body: Record<string, unknown>): string
  listening(session: string): void
  /** Whether this session already has a board. */
  /** Whether the conversation has a board, and whether its map is seen at an angle. */
  knows(session: string): { board: boolean; deep: boolean }
}
const listeners = new Map<string, ServerResponse>()

/** Hands words to the agent of a session. False when it is not listening. */
export function tell(session: string | undefined, message: { text: string; now: boolean }): boolean {
  const res = session ? listeners.get(session) : undefined
  return res && !res.destroyed ? (res.write(`${JSON.stringify(message)}\n`), true) : false
}
export const isListening = (session: string | undefined): boolean => !!session && listeners.has(session)

async function read(req: IncomingMessage): Promise<Record<string, unknown>> {
  const parts: Buffer[] = []
  let size = 0
  for await (const c of req) { size += (c as Buffer).length; if (size > MAX) throw new Error('too large'); parts.push(c as Buffer) }
  const v: unknown = JSON.parse(Buffer.concat(parts).toString('utf8'))
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('not an object')
  return v as Record<string, unknown>
}

export async function startServer(h: Handlers): Promise<() => void> {
  const token = randomBytes(32).toString('base64url')
  const want = Buffer.from(`Bearer ${token}`)
  const send = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
  const server = createServer((req, res) => {
    void (async () => {
      const got = Buffer.from(req.headers.authorization ?? '')
      const local = /^127\.0\.0\.1(:\d+)?$/.test(req.headers.host ?? '')
      // A web page can reach this port too: it has no token, and its Origin header gives it away.
      if (!local || req.headers.origin || got.length !== want.length || !timingSafeEqual(got, want)) return send(res, 403, { text: 'no' })
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      if (req.method === 'GET' && url.pathname === '/v1/hello') return send(res, 200, { version: PROTOCOL, ...h.knows(url.searchParams.get('session') ?? '') })
      if (req.method === 'GET' && url.pathname === '/v1/listen') {
        const s = url.searchParams.get('session') ?? ''
        listeners.get(s)?.end()
        res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' })
        res.write('\n')
        listeners.set(s, res)
        res.on('close', () => { if (listeners.get(s) === res) listeners.delete(s) })
        return h.listening(s)
      }
      if (req.method !== 'POST') return send(res, 404, { text: 'no such thing' })
      const body = await read(req)
      if (url.pathname === '/v1/open') return send(res, 200, await h.open(body))
      if (url.pathname === '/v1/call') return send(res, 200, await h.call(body))
      if (url.pathname === '/v1/events') { const remind = h.events(body); return send(res, 200, remind ? { remind } : {}) }
      send(res, 404, { text: 'no such thing' })
    })().catch(err => { if (!res.headersSent) send(res, 400, { text: `Diorama could not do that: ${String(err).slice(0, 200)}`, isError: true }) })
  })
  server.requestTimeout = 0
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  writeJson(LINK, { version: PROTOCOL, port: (server.address() as AddressInfo).port, token })
  return () => {
    // Another copy may have written its own link since; that one is not ours to remove.
    if (readJson<{ token: string }>(LINK)?.token === token) rmSync(LINK, { force: true })
    server.close(); server.closeAllConnections()
  }
}
