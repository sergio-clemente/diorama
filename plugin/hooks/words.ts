/** What the board says about a tool in use: a verb and a file's name. Never content, never a whole command. */
const VERBS: Record<string, string> = { Read: 'Reading', Edit: 'Editing', Write: 'Writing', NotebookEdit: 'Editing', Grep: 'Searching', Glob: 'Looking for files', WebSearch: 'Searching the web', WebFetch: 'Reading a page', Skill: 'Using a skill', Agent: 'Starting an agent', Task: 'Starting an agent' }

export function nowFrom(tool: string, input: unknown): string | null {
  if (tool.startsWith('mcp__diorama__') || tool === 'ToolSearch') return null
  const f = (typeof input === 'object' && input ? input : {}) as Record<string, unknown>
  if (tool === 'Bash' || tool === 'PowerShell') return typeof f.description === 'string' && f.description.trim() ? f.description.trim().slice(0, 100) : 'Running a command'
  if (tool.startsWith('mcp__')) return `Using ${(tool.split('__')[1] ?? 'a tool').replace(/[_-]+/g, ' ').slice(0, 40)}`
  const path = typeof f.file_path === 'string' ? f.file_path : typeof f.notebook_path === 'string' ? f.notebook_path : ''
  const name = path.split(/[\\/]/).pop() ?? ''
  const verb = VERBS[tool]
  return verb ? (name ? `${verb} ${name}`.slice(0, 100) : verb) : `Using ${tool}`.slice(0, 60)
}

/** "[orders-api] Build the endpoints" works on the node `orders-api`. */
export function agentFrom(description: string): { name: string; node?: string } {
  const m = /^\s*\[([\w-]{1,60})\]\s*(.*)$/s.exec(description)
  const name = (m ? m[2]! : description).trim().slice(0, 50) || 'Agent'
  return m ? { name, node: m[1]!.toLowerCase() } : { name }
}
