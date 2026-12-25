import { contrast } from '../shared/color'
import type { Issue } from '../shared/types'

const hex = (rgb: string) => { const n = rgb.match(/[\d.]+/g)?.map(Number); return n && n.length === 3 ? `#${n.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}` : null }

/** Lines on the overview that run through a title, or through the picture of a step they do not belong to. */
function linesOverSteps(): Issue[] {
  const steps = [...document.querySelectorAll<HTMLElement>('.world .node')].map(n => ({ id: n.dataset.node!, plate: n.querySelector('.plate')!.getBoundingClientRect(), mark: n.querySelector('.mark')!.getBoundingClientRect() }))
  const holds = (r: DOMRect, x: number, y: number) => x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1
  const out: Issue[] = []
  for (const line of document.querySelectorAll<SVGGElement>('.world .lines g')) {
    const path = line.querySelector<SVGPathElement>('.rail')!, m = path.getScreenCTM(), { from, to } = line.dataset
    if (!m) continue
    const length = path.getTotalLength(), points = Array.from({ length: 81 }, (_, i) => path.getPointAtLength((length * i) / 80).matrixTransform(m))
    for (const s of steps) {
      const own = s.id === from || s.id === to
      const what = points.some(p => holds(s.plate, p.x, p.y)) ? 'title' : !own && points.some(p => holds(s.mark, p.x, p.y)) ? 'picture' : null
      if (what) out.push({ level: 'fix', where: `${from} to ${to}`, text: `This line runs through the ${what} of "${s.id}". Move "${s.id}" or one end of the line to a free row or column with \`at\`.` })
    }
  }
  return out.slice(0, 6)
}

/** The words in the middle of a ring, where a step on the ring lies over them. */
function ringWordsHidden(): Issue[] {
  const plates = [...document.querySelectorAll<HTMLElement>('.world .node .plate')].map(e => e.getBoundingClientRect())
  return [...document.querySelectorAll<HTMLElement>('.world .ringwords')].flatMap(w => {
    const loop = w.parentElement?.querySelector<HTMLElement>('[data-target]')?.dataset.target ?? 'loop'
    const hit = [...w.querySelectorAll<HTMLElement>('.ringword, .ringnumber, .ringgoal, .ringnext, .ringtags > span')].some(e => { const r = e.getBoundingClientRect(); return plates.some(p => Math.min(r.right, p.right) - Math.max(r.left, p.left) > 3 && Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top) > 3) })
    return hit ? [{ level: 'fix' as const, where: loop, text: 'A step lies over the words in the middle of this ring. Shorten `until`, `every` or the scores.' }] : []
  })
}

/** Problems only a drawing shows: text that does not fit, things on top of each other, a sealed scene that never came up. */
export function lookForProblems(): Issue[] {
  const out: Issue[] = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-fit]')) {
    if (!el.offsetParent) continue
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3) out.push({ level: 'fix', where: el.closest<HTMLElement>('[data-target]')?.dataset.target ?? 'text', text: `"${el.textContent}" is cut off. Shorten it.` })
  }
  for (const img of document.querySelectorAll<HTMLImageElement>('.picture, .partpic, .ground, .drawn, .ringart')) if (img.complete && !img.naturalWidth) out.push({ level: 'fix', where: img.closest<HTMLElement>('[data-target]')?.dataset.target ?? (img.className === 'ground' ? 'look.ground' : 'look.backdrop'), text: 'This SVG does not draw. Close every tag, quote every attribute and give it a viewBox.' })
  for (const el of document.querySelectorAll<HTMLElement>('.linklabel, .zone span, .parttitle, .plate, .badge')) {
    const s = getComputedStyle(el), [text, under] = [hex(s.color), hex(s.backgroundColor)]
    if (text && under && contrast(text, under) < 3) { out.push({ level: 'fix', where: el.textContent || 'label', text: 'This label can hardly be read on its background. Change the palette.' }); break }
  }
  out.push(...linesOverSteps(), ...ringWordsHidden())
  const solid = [...document.querySelectorAll<HTMLElement>('.scenestage [data-solid]')].map(e => ({ id: e.dataset.solid!, r: e.getBoundingClientRect() }))
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
    if (a.r.left < b.r.right - 2 && b.r.left < a.r.right - 2 && a.r.top < b.r.bottom - 2 && b.r.top < a.r.bottom - 2) out.push({ level: 'fix', where: `${a.id}, ${b.id}`, text: 'These overlap on screen.' })
  }))
  const frame = document.querySelector<HTMLElement>('.scenestage .sealed')
  if (frame && frame.dataset.ready !== 'true') out.push({ level: 'fix', where: 'script', text: 'The handmade scene did not load.' })
  return out
}
