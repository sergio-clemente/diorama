/** What the mod and the Diorama window say to each other, version 1. */
export interface LinkFile { version: 1; port: number; token: string }
export type SessionEvent =
  | { kind: 'busy'; on: boolean }
  | { kind: 'agent.start'; id: string; name: string; type?: string; node?: string }
  | { kind: 'agent.now'; id: string; now: string }
  | { kind: 'agent.end'; id: string; ok: boolean }
  | { kind: 'main.now'; now: string }
  | { kind: 'ended' }
export interface Reply { text: string; image?: string; isError?: boolean }
/** Something the user said on the board. `now`: do not wait for the turn to end. */
export interface FromBoard { text: string; now: boolean }

declare module 'claude-code' {
  interface PluginState {
    /** `hasBoard`: this conversation has a board, so the chat offers to open it. It stays with the conversation. */
    diorama: { hasBoard: boolean; isOpening: boolean }
  }
}
