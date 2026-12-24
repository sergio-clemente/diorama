import { contextBridge, ipcRenderer } from 'electron'
import type { Issue, Snapshot, StageCommand, UserAction, ViewId } from '../shared/types'

const api = {
  snapshot: (): Promise<Snapshot> => ipcRenderer.invoke('snapshot'),
  act: (a: UserAction): void => ipcRenderer.send('act', a),
  checked: (issues: Issue[]): void => ipcRenderer.send('checked', issues),
  onState: (f: (s: Snapshot) => void) => { ipcRenderer.on('state', (_e, s: Snapshot) => f(s)) },
  onCommand: (f: (c: StageCommand) => void) => { ipcRenderer.on('command', (_e, c: StageCommand) => f(c)) },
  onCheck: (f: (c: { snapshot: Snapshot; scene?: string; view?: ViewId; journey?: string }) => void) => { ipcRenderer.on('check', (_e, c) => f(c)) },
}
export type Api = typeof api
contextBridge.exposeInMainWorld('diorama', api)
