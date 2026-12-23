import { contrast } from '../shared/color'
import type { Issue } from '../shared/types'

const hex = (rgb: string) => { const n = rgb.match(/[\d.]+/g)?.map(Number); return n && n.length === 3 ? `#${n.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}` : null }

/** Problems only a drawing shows: text that does not fit, things on top of each other, a sealed scene that never came up. */
export function lookForProblems(): Issue[] {
  const out: Issue[] = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-fit]')) {
    if (!el.offsetParent) continue
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3) out.push({ level: 'fix', where: el.closest<HTMLElement>('[data-target]')?.dataset.target ?? 'text', text: `"${el.textContent}" is cut off. Shorten it.` })
  }
  for (const img of document.querySelectorAll<HTMLImageElement>('.picture, .partpic, .ground, .drawn')) if (img.complete && !img.naturalWidth) out.push({ level: 'fix', where: img.closest<HTMLElement>('[data-target]')?.dataset.target ?? (img.className === 'ground' ? 'look.ground' : 'look.backdrop'), text: 'This SVG does not draw. Close every tag, quote every attribute and give it a viewBox.' })
  for (const el of document.querySelectorAll<HTMLElement>('.linklabel, .zone span, .parttitle, .plate, .badge')) {
    const s = getComputedStyle(el), [text, under] = [hex(s.color), hex(s.backgroundColor)]
    if (text && under && contrast(text, under) < 3) { out.push({ level: 'fix', where: el.textContent || 'label', text: 'This label can hardly be read on its background. Change the palette.' }); break }
  }
  const solid = [...document.querySelectorAll<HTMLElement>('.scenestage [data-solid]')].map(e => ({ id: e.dataset.solid!, r: e.getBoundingClientRect() }))
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
    if (a.r.left < b.r.right - 2 && b.r.left < a.r.right - 2 && a.r.top < b.r.bottom - 2 && b.r.top < a.r.bottom - 2) out.push({ level: 'fix', where: `${a.id}, ${b.id}`, text: 'These overlap on screen.' })
  }))
  const frame = document.querySelector<HTMLElement>('.scenestage .sealed')
  if (frame && frame.dataset.ready !== 'true') out.push({ level: 'fix', where: 'script', text: 'The handmade scene did not load.' })
  return out
}
