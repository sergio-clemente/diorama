import path from 'node:path'
import type { Look, SavedLook } from '../shared/types'
import { HOME, readJson, writeJson } from './store'

/** Looks the person liked and kept, for any board. */
const FILE = path.join(HOME, 'looks.json')
let kept = (readJson<{ name: string; look: Look }[]>(FILE) ?? []).filter(k => typeof k?.name === 'string' && k.look?.palette && Array.isArray(k.look.backdrop))
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export const coloursOf = (look: Look): string[] => { const sky = look.backdrop.find(l => l.kind === 'sky'); return [...(sky?.kind === 'sky' ? sky.colors : [look.palette.surface]).slice(0, 3), look.palette.surface, look.palette.accent, look.palette.ink] }
export const savedLooks = (): SavedLook[] => kept.map(k => ({ name: k.name, colors: coloursOf(k.look) }))
export const findLook = (name: string): Look | undefined => kept.find(k => same(k.name, name))?.look
/** Without the ground: that drawing belongs to one plan. */
export function keepLook(name: string, look: Look): void {
  const { ground: _own, ...rest } = look, called = name.trim().slice(0, 40)
  if (!called) return
  kept = [{ name: called, look: { ...rest, name: called } }, ...kept.filter(k => !same(k.name, called))].slice(0, 40)
  writeJson(FILE, kept)
}
export function dropLook(name: string): void { kept = kept.filter(k => !same(k.name, name)); writeJson(FILE, kept) }
