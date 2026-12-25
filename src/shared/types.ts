/** The board: what an agent sends and what the window draws. Everything here is plain JSON. */

export const STATES = ['planned', 'working', 'waiting', 'blocked', 'done', 'failed', 'skipped'] as const
export type NodeState = (typeof STATES)[number]
export const NODE_TYPES = ['step', 'milestone', 'decision', 'question', 'finding', 'output'] as const
export type NodeType = (typeof NODE_TYPES)[number]
/** The atlas (all journeys), the calendar and the decisions are there by themselves, when there is something to show. */
export const VIEWS = ['overview', 'presentation', 'atlas', 'timeline', 'agents', 'calendar', 'decisions'] as const
export type ViewId = (typeof VIEWS)[number]

export const FONTS = {
  overpass: "'Overpass Variable'",
  hanken: "'Hanken Grotesk Variable'",
  bricolage: "'Bricolage Grotesque Variable'",
  newsreader: "'Newsreader Variable'",
  alegreya: "'Alegreya Sans'",
  youngserif: "'Young Serif'",
  fell: "'IM Fell English'",
  gaegu: "'Gaegu'",
  fredoka: "'Fredoka Variable'",
} as const
export type FontKey = keyof typeof FONTS

/** One layer of the world behind the map. `depth` 0 is far away (hardly moves), 1 moves with the map. */
export type BackdropLayer = { depth?: number; opacity?: number } & (
  | { kind: 'sky'; colors: string[]; angle?: number }
  | { kind: 'stars'; color?: string; count?: number }
  | { kind: 'sun'; color: string; x: number; y: number; size: number }
  | { kind: 'clouds'; color: string; y?: number; count?: number }
  /** Buildings whose windows light up as the work gets done. */
  | { kind: 'skyline'; color: string; lit?: string; height: number; seed?: number }
  | { kind: 'hills'; color: string; height: number; seed?: number }
  | { kind: 'water'; color: string; height: number }
  /** The agent's own drawing: an `<svg>` document, drawn as a picture. With `foot`, `y` counts up from the bottom edge. */
  | { kind: 'svg'; svg: string; x?: number; y?: number; width?: number; foot?: boolean }
)

export interface Ground { svg: string; at: { col: number; row: number }; size: { cols: number; rows: number }; /** Fades out toward its edges. On a tilted board it does, unless this is false. */ fade?: boolean }
/** What a tilted board stands on. It has no edge: it runs on past the steps and fades into the backdrop. */
export interface FloorLook { pattern?: 'grid' | 'tiles' | 'dots' | 'waves' | 'plain'; /** The floor itself. Left out, the backdrop is the floor. */ color?: string; /** The lines or dots on it. */ line?: string }
/** How rings are drawn. What is left out follows the look's lines. */
export interface RingLook {
  /** road, rails, a path, or thread wound once more for each round; none leaves it to the agent's own drawing. */
  line?: 'road' | 'rails' | 'path' | 'thread' | 'none'
  marks?: 'arrows' | 'footprints' | 'none'
  /** What earlier rounds are written on. */
  tags?: 'cards' | 'stones' | 'papers'
  /** What stands in the way out until the goal is met. */
  gate?: 'barrier' | 'signal' | 'gate' | 'none'
  /** The colour inside the ring and of the words on it. Left out, the backdrop shows through. */
  fill?: string
  ink?: string
}
export interface Look {
  name: string
  palette: {
    /** Panels, plates and signs. */
    surface: string
    ink: string
    muted: string
    /** Text set straight on the backdrop. */
    onSky: string
    accent: string
    /** The main colour of the pictures inside scenes. */
    part?: string
    states?: Partial<Record<NodeState, string>>
  }
  type: { display: FontKey; body: FontKey }
  /** station: a sign under a mark. card: a plain plate. note: a paper card held by a pin. block: a solid block on a floor seen at an angle. */
  node: 'station' | 'card' | 'note' | 'block'
  /** thread runs from pin to pin; trail wanders like a footpath. */
  edge: 'transit' | 'curve' | 'thread' | 'trail'
  traveller: 'train' | 'dot' | 'none'
  corner: number
  ring?: RingLook
  backdrop: BackdropLayer[]
  /** A drawing the plan stands on. It lies on the same grid as the steps and moves with them. */
  ground?: Ground
  /** The endless floor under a tilted plan. */
  floor?: FloorLook
  /** The ground is seen at an angle, and the steps stand on it. Blocks always are. */
  tilt?: boolean
  /** How the map changes to another journey. Left out, it fades and slides. */
  turn?: 'slide' | 'fade' | 'zoom' | 'none'
  /** 1 is the normal pace; 1.5 is slower and calmer. */
  pace?: number
}

export interface Track { id: string; title: string; color: string }

/** Steps joined by lines, from a start to an end. Each one has a page of its own, with its own map and presentation. */
export interface Journey {
  id: string
  title?: string | undefined
  /** The person named it: the agent cannot name it again. */
  held?: boolean | undefined
  /** What its steps stand on. The look's own ground is that of the first journey. */
  ground?: Ground
}

export interface BoardNode {
  id: string
  title: string
  journey?: string
  type: NodeType
  state: NodeState
  /** One or two sentences: what this is. */
  text?: string
  track?: string
  /** The agent's own small drawing (an `<svg>`), in place of the usual mark. It is pale until the step begins. */
  picture?: string
  /** 0 to 1, for a working step. */
  progress?: number
  /** What is happening right now, in a few words. */
  now?: string
  /** Who works on it (an agent's name). */
  by?: string
  /** Place on the grid. Left out, the board places it. */
  at?: { col: number; row: number } | undefined
  /** What the person set with their own hands; the agent cannot change it back. */
  held?: { at?: boolean | undefined; title?: boolean | undefined; journey?: boolean | undefined } | undefined
  /** Checklist or results shown when opened. */
  items?: { text: string; done?: boolean }[]
  /** The scene inside this step. */
  scene?: string
  /** An "Explain this" request is waiting for a scene. */
  sceneWanted?: boolean
  startedAt?: number
  endedAt?: number
  /** When an agent last said anything about it. */
  saidAt?: number
  results?: Result[]
  /** The day, or the day and time, it is to be ready. */
  due?: number
  /** What this was chosen over, and why not. */
  rejected?: { title: string; why?: string }[]
}

/** One time through a loop, once it is over. */
export interface Round {
  n: number
  /** When it ended, and when its first step began. */
  at: number
  from?: number
  /** The result in a word or two, for its tag: "7 of 10". */
  score?: string
  result?: string
  /** Why there was another. */
  why?: string
  ok?: boolean
  steps?: Record<string, { state: NodeState; from?: number; to?: number }>
}
/** Steps that are gone through again and again: until a goal is met, a number of times, or by the clock. Drawn as a ring. */
export interface Loop {
  id: string
  title?: string | undefined
  /** In the order they come round. */
  steps: string[]
  until?: string
  times?: number
  /** The rhythm in words ("Every morning"), and as a gap ("1d") to tell the coming runs from. */
  every?: string
  gap?: string
  next?: number
  /** After this day it no longer runs. */
  last?: number
  /** What one time through is called here: Round, Night, Sprint. */
  word?: string
  past: Round[]
  /** The goal is met. */
  done?: boolean
  /** The middle of the ring on the grid. */
  at?: { col: number; row: number } | undefined
  /** The person put it there. */
  held?: boolean | undefined
  /** The agent's own drawing under the ring, and whether it turns while a step is worked on. */
  art?: string
  spin?: boolean
}

/** What a step produced. Pictures are copies kept beside the board (`/results/<board>/<name>`); a file is only named, and shown in its folder. */
export type Result = { id: string; title: string } & (
  | { kind: 'picture'; src: string }
  | { kind: 'compare'; before: string; after: string }
  | { kind: 'file'; path: string }
)

/** Something that happened to a step, kept so that the board can be seen as it was. */
export interface Moment { at: number; node: string; kind: 'added' | 'state' | 'scene' | 'result' | 'round'; /** The round that ended. */ n?: number; was?: NodeState; state?: NodeState }

export interface BoardEdge { id: string; from: string; to: string; track?: string; label?: string }

export const NOTE_KINDS = ['explain', 'tip', 'warning', 'why'] as const
export interface Note {
  id: string
  /** A node's id, or `scene:part` for a part of a scene. */
  on: string
  kind: (typeof NOTE_KINDS)[number]
  text: string
  more?: string
  by?: string
}

/** One stop of the presentation. */
export interface Stop {
  id: string
  /** Left out, it is the journey of what the stop shows. */
  journey?: string
  title: string
  say?: string
  chapter?: string
  node?: string
  scene?: string
  step?: number
  /** The ring to show, with how its rounds went. */
  loop?: string
  /** Nodes to frame together. */
  frame?: string[]
}

export const PART_KINDS = ['client', 'gateway', 'service', 'queue', 'database', 'file', 'external', 'page', 'person', 'function'] as const
export type PartKind = (typeof PART_KINDS)[number]
export interface ScenePart {
  id: string
  title: string
  kind: PartKind
  text?: string
  at?: { col: number; row: number }
  group?: string
  /** The agent's own small drawing (an `<svg>`), in place of the kind's picture. */
  picture?: string
  /** A scene inside this part. */
  scene?: string
  state?: NodeState
}
export interface SceneLink { id: string; from: string; to: string; label?: string; kind?: 'call' | 'event' | 'data' }
export interface SceneStep { title: string; text?: string; focus?: string[]; send?: string[] }

interface SceneBase { id: string; title: string; text?: string; steps?: SceneStep[] }
export type MapScene = SceneBase & { kind: 'map' | 'flow'; parts: ScenePart[]; links: SceneLink[]; groups?: { id: string; title: string }[] }
export type SequenceScene = SceneBase & {
  kind: 'sequence'
  actors: { id: string; title: string; kind?: PartKind }[]
  messages: { id: string; from: string; to: string; label: string; kind?: 'call' | 'event' | 'reply'; text?: string }[]
}
export interface TreeItem { name: string; text?: string; state?: NodeState; children?: TreeItem[] }
export type TreeScene = SceneBase & { kind: 'tree'; root: TreeItem }
export type CompareScene = SceneBase & {
  kind: 'compare'
  before: { title: string; items: string[] }
  after: { title: string; items: string[] }
}
export type TimelineScene = SceneBase & { kind: 'timeline'; unit?: string; /** The numbers are hours of a day: 13 reads 13:00, and 25 is one in the morning. */ clock?: boolean; bars: { id: string; title: string; start: number; end: number; track?: string; text?: string }[] }
export interface MockBlock { kind: 'bar' | 'title' | 'text' | 'button' | 'image' | 'input' | 'list' | 'map' | 'tabs' | 'row'; label?: string; items?: string[]; id?: string; note?: string }
export type MockupScene = SceneBase & { kind: 'mockup'; frame: 'phone' | 'browser'; blocks: MockBlock[] }
export type ChartScene = SceneBase & { kind: 'chart'; chart: 'bar' | 'line'; unit?: string; labels: string[]; series: { name: string; values: number[]; color?: string }[] }
/** The agent's own HTML, SVG, CSS and script, run in a sealed frame. */
export type HandmadeScene = SceneBase & { kind: 'handmade'; html: string }
export type Scene = MapScene | SequenceScene | TreeScene | CompareScene | TimelineScene | MockupScene | ChartScene | HandmadeScene
export const SCENE_KINDS = ['map', 'flow', 'sequence', 'tree', 'compare', 'timeline', 'mockup', 'chart', 'handmade'] as const

export interface AgentOnBoard {
  id: string
  name: string
  kind?: string
  node?: string
  state: 'running' | 'finished' | 'failed'
  /** What it does right now: a tool's name and what it is on. */
  now?: string
  tools: number
  startedAt: number
  endedAt?: number
}

export interface Ask {
  id: string
  node?: string
  kind: 'question' | 'approval'
  text: string
  options: string[]
  answer?: string
  at: number
}

export type FeedbackKind = 'comment' | 'answer' | 'change' | 'pause' | 'resume' | 'explain' | 'skip' | 'add' | 'move' | 'edit'
/** What the person changes on the board themselves. */
export type Edit =
  | { do: 'board-title'; title: string }
  | { do: 'journey-title'; journey: string; title: string }
  | { do: 'title'; node: string; title: string }
  | { do: 'place'; node: string; at: { col: number; row: number } }
  /** To another journey; an empty `to` is a new one. */
  | { do: 'journey'; node: string; to: string }
export interface Feedback {
  id: string
  kind: FeedbackKind
  /** The node, note, scene part or ask it is about. */
  on?: string
  text: string
  /** queued: waits here. sent: on its way. seen: the agent has read it. done: the agent acted on it. */
  state: 'queued' | 'sent' | 'seen' | 'done'
  reply?: string
  at: number
}

export interface LogLine { at: number; text: string; node?: string; by?: string }

export interface Board {
  id: string
  title: string
  /** The person chose the title. */
  held?: boolean | undefined
  goal?: string
  look: Look
  /** Left out, or empty, the board finds them by itself. */
  journeys?: Journey[]
  tracks: Track[]
  nodes: BoardNode[]
  edges: BoardEdge[]
  loops?: Loop[]
  notes: Note[]
  story: Stop[]
  scenes: Record<string, Scene>
  /** The extra views the agent chose, at most two. */
  views: ViewId[]
  agents: AgentOnBoard[]
  asks: Ask[]
  feedback: Feedback[]
  log: LogLine[]
  history?: Moment[]
  /** Put away by the person: it is kept, out of sight. */
  archived?: boolean
  session?: string
  live: boolean
  /** Whether the agent is working (a turn runs) right now. */
  busy: boolean
  isExample?: boolean
  createdAt: number
  updatedAt: number
}

/** What the window shows besides the board; the agent may change all of it. */
export interface Stage {
  /** The agent's own stylesheet, over the whole window. */
  css: string
  panels: { id: string; title: string; html: string; side: 'left' | 'right' | 'bottom'; size?: number }[]
  /** Parts of the interface hidden by the agent. */
  hidden: ('progress' | 'minimap' | 'legend')[]
  hold: boolean
  mini: boolean
}

export interface ShelfItem { id: string; title: string; live: boolean; progress: number; updatedAt: number; isExample?: boolean; archived?: boolean; /** Something waits for the person. */ needsYou?: boolean; colors: string[] }

/** What the renderer is told to do once (camera moves, view changes). */
export type StageCommand =
  | { do: 'view'; view: ViewId }
  | { do: 'go'; journey?: string; node?: string; loop?: string; scene?: string; step?: number; fit?: true; zoom?: number }
  | { do: 'stop'; stop: string }
  | { do: 'play'; on: boolean }
  /** The person is back: show what changed since. */
  | { do: 'news'; since: number }
  | { do: 'highlight'; nodes: string[] }
  | { do: 'toast'; text: string; undo?: boolean; /** Offers to show the file just saved. */ show?: boolean }

export interface SavedLook { name: string; colors: string[] }
/** What the person set for all boards. */
export interface Settings { voice: boolean; sounds: boolean }
export interface Snapshot { board: Board | null; stage: Stage; shelf: ShelfItem[]; strings: 'en' | 'pt'; looks: SavedLook[]; settings: Settings; /** A page saved for others: only to look at. */ shared?: true }

export type UserAction =
  | { type: 'feedback'; kind: FeedbackKind; on?: string; text: string; ask?: string }
  | { type: 'send-queued' }
  | { type: 'open-board'; id: string }
  | { type: 'shelf'; id: string; do: 'rename' | 'archive' | 'restore' | 'delete'; title?: string }
  | { type: 'hold'; on: boolean }
  | { type: 'mini'; on: boolean }
  | { type: 'fullscreen'; on: boolean }
  | { type: 'edit'; edit: Edit }
  | { type: 'undo' }
  | { type: 'look'; do: 'save' | 'use' | 'drop'; name: string }
  | { type: 'setting'; set: Partial<Settings> }
  | { type: 'export'; as: 'png' | 'pdf' | 'html'; journey?: string }
  /** Shows a result's file, or without one the last thing saved, in its folder. */
  | { type: 'reveal'; node?: string; result?: string }
  | { type: 'reset-look' }
  | { type: 'language'; to: 'en' | 'pt' }
  | { type: 'active' }

/** Something to draw where nobody sees it, to check it or to take its picture. */
export interface DrawJob { snapshot: Snapshot; scene?: string; view?: ViewId; journey?: string; /** A stop by its number; -1 is the whole journey with room for a title. */ stop?: number; /** Without the interface. `titled` writes the board's name on it; `plain` leaves the words out. */ bare?: 'titled' | 'plain'; wait?: number }

export interface Issue { level: 'fix' | 'hint'; where: string; text: string }
