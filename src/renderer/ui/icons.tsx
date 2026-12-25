import type { JSX } from 'react'
import type { NodeState, PartKind } from '../../shared/types'

/** One family: 24 grid, 2px round strokes. */
const I = ({ children, size = 18 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />, cross: <path d="M7 7l10 10M17 7L7 17" />, bar: <path d="M6 12h12" />, skip: <path d="M6 7l6 5-6 5M13 7l6 5-6 5" />,
  hand: <path d="M12 7v6M12 17v.01" />, dot: <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />, flag: <path d="M7 20V5h10l-2.5 3.5L17 12H7" />,
  question: <path d="M9 9.2a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1-1.4 2.1M12 17.5v.01" />, fork: <path d="M7 5v5c0 3 10 2 10 6v3M7 10v9" />, spark: <path d="M12 5v4M12 15v4M5 12h4M15 12h4" />, box: <path d="M5 8l7-3 7 3v8l-7 3-7-3zM5 8l7 3 7-3M12 11v8" />,
  dots: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="3" />, picture: <path d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15 9h.01" />, page: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />, keep: <path d="M7 4h10v16l-5-4-5 4z" />, save: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14" />, voice: <path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />, note: <path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" />,
  find: <path d="M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M14.5 14.5L20 20" />, down: <path d="M7 10l5 5 5-5" />, away: <path d="M4 5h16v4H4zM6 9v10h12V9M10 13h4" />, bin: <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
  pen: <path d="M5 19l1-4L16 5l3 3L9 18z" />, replay: <path d="M5 12a7 7 0 1 0 2.5-5.4M7 3v4h4M12 8.5V12l2.5 1.5" />, move: <path d="M12 4v16M4 12h16M9.5 6.5L12 4l2.5 2.5M9.5 17.5L12 20l2.5-2.5M6.5 9.5L4 12l2.5 2.5M17.5 9.5L20 12l-2.5 2.5" />,
  play: <path d="M8 6l10 6-10 6z" />, pause: <path d="M9 6v12M15 6v12" />, left: <path d="M14 6l-6 6 6 6" />, right: <path d="M10 6l6 6-6 6" />, shelf: <path d="M4 6h16M4 12h16M4 18h10" />, still: <path d="M8 11V7a1.5 1.5 0 0 1 3 0v4V5.5a1.5 1.5 0 0 1 3 0V11V7.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6c-3 0-4-1.5-6-5.5a1.5 1.5 0 0 1 2.600-1.400L8 14" />,
  mini: <path d="M4 5h16v14H4zM13 13h7v6h-7z" />, full: <path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" />, fit: <path d="M4 12h3M17 12h3M12 4v3M12 17v3M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5" />, inside: <path d="M10.5 5.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10M14.5 14.5L19 19M10.5 8.5v4M8.5 10.5h4" />,
  bubble: <path d="M5 6h14v9h-8l-4 3.5V15H5z" />, follow: <path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M5.5 7a8.5 8.5 0 0 0 0 10M18.5 7a8.5 8.5 0 0 1 0 10" />, key: <path d="M6 7h.01M10 7h8M6 12h.01M10 12h8M6 17h.01M10 17h8" />,
} satisfies Record<string, JSX.Element>
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size }: { name: IconName; size?: number }) => <I size={size}>{PATHS[name]}</I>
export const STATE_ICON: Record<NodeState, IconName> = { planned: 'dot', working: 'dot', waiting: 'hand', blocked: 'bar', done: 'check', failed: 'cross', skipped: 'skip' }

/** A small picture for each kind of part. Solid shapes in the board's own colours. */
export function PartPicture({ kind }: { kind: PartKind }): JSX.Element {
  const a = 'var(--part)', b = 'var(--ink)', c = 'var(--surface)'
  const art: Record<PartKind, JSX.Element> = {
    client: <><rect x="22" y="3" width="28" height="46" rx="6" fill={b} /><rect x="25" y="8" width="22" height="33" rx="2" fill={a} /><rect x="28" y="12" width="16" height="9" rx="2" fill={c} /><rect x="28" y="24" width="16" height="3" rx="1.5" fill={c} /><rect x="28" y="30" width="10" height="3" rx="1.5" fill={c} /><circle cx="36" cy="45" r="1.800" fill={c} /></>,
    gateway: <><path d="M10 49V22a26 19 0 0 1 52 0v27H48V26a12 10 0 0 0-24 0v23z" fill={b} /><rect x="6" y="46" width="60" height="5" rx="2" fill={a} /><path className="gate" d="M24 38h24" stroke={a} strokeWidth="4" strokeLinecap="round" /><circle cx="24" cy="38" r="4" fill={a} /></>,
    service: <><path d="M12 50V20l24-14 24 14v30z" fill={a} /><path d="M12 20l24-14 24 14-24 9z" fill={b} /><rect x="19" y="32" width="8" height="8" rx="1.5" fill={c} /><rect x="32" y="32" width="8" height="8" rx="1.5" fill={c} /><rect x="45" y="32" width="8" height="8" rx="1.5" fill={c} /><rect x="31" y="43" width="10" height="7" rx="1" fill={b} /></>,
    queue: <><rect x="4" y="14" width="64" height="26" rx="13" fill={b} /><rect x="13" y="20" width="11" height="14" rx="3" fill={a} /><rect x="28" y="20" width="11" height="14" rx="3" fill={a} /><rect x="43" y="20" width="11" height="14" rx="3" fill={c} opacity=".5" /><path d="M59 23l4 4-4 4" stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
    database: <><path d="M14 12v28c0 5 10 9 22 9s22-4 22-9V12z" fill={a} /><path d="M14 22c0 5 10 9 22 9s22-4 22-9M14 32c0 5 10 9 22 9s22-4 22-9" stroke={c} strokeWidth="2.5" fill="none" /><ellipse cx="36" cy="12" rx="22" ry="8" fill={b} /></>,
    file: <><path d="M19 3h24l12 12v36H19z" fill={a} /><path d="M43 3v12h12z" fill={b} /><path d="M26 25h22M26 32h22M26 39h13" stroke={c} strokeWidth="3" strokeLinecap="round" /></>,
    external: <><path d="M20 44a12 12 0 0 1-1-24 17 17 0 0 1 32-2 13 13 0 0 1 2 26z" fill={c} stroke={b} strokeWidth="3" strokeDasharray="5 5" /><path d="M30 35l12-12M33 23h9v9" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
    page: <><rect x="8" y="6" width="56" height="42" rx="5" fill={b} /><rect x="11" y="15" width="50" height="30" rx="2" fill={c} /><circle cx="15" cy="10.5" r="1.800" fill={a} /><circle cx="21" cy="10.5" r="1.800" fill={a} /><rect x="16" y="20" width="18" height="20" rx="2" fill={a} /><path d="M39 23h16M39 30h16M39 37h9" stroke={b} strokeWidth="3" strokeLinecap="round" /></>,
    person: <><circle cx="36" cy="15" r="11" fill={b} /><path d="M14 50a22 20 0 0 1 44 0z" fill={a} /></>,
    function: <><rect x="14" y="5" width="44" height="44" rx="10" fill={b} /><path d="M42 15c-7-2-8 2-9 8l-3 15c-1 4-3 5-7 4M27 26h14" stroke={a} strokeWidth="4" fill="none" strokeLinecap="round" /></>,
  }
  return <svg viewBox="0 0 72 54" width="72" height="54" aria-hidden="true">{art[kind]}</svg>
}
