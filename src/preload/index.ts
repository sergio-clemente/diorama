import { contextBridge, ipcRenderer } from 'electron'
import type { DrawJob, Issue, Snapshot, StageCommand, UserAction } from '../shared/types'

const api = {
  snapshot: (): Promise<Snapshot> => ipcRenderer.invoke('snapshot'),
  act: (a: UserAction): void => ipcRenderer.send('act', a),
  checked: (issues: Issue[]): void => ipcRenderer.send('checked', issues),
  onState: (f: (s: Snapshot) => void) => { ipcRenderer.on('state', (_e, s: Snapshot) => f(s)) },
  onCommand: (f: (c: StageCommand) => void) => { ipcRenderer.on('command', (_e, c: StageCommand) => f(c)) },
  onCheck: (f: (c: DrawJob) => void) => { ipcRenderer.on('check', (_e, c: DrawJob) => f(c)) },
  onPrint: (f: (job: never) => void) => { ipcRenderer.on('print', (_e, job) => f(job as never)) },
  printed: (): void => ipcRenderer.send('printed'),
}
export type Api = typeof api
contextBridge.exposeInMainWorld('diorama', api)
