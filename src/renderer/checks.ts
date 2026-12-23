import type { Issue } from '../shared/types'

/** Problems only a drawing shows: text that does not fit, things on top of each other, a sealed scene that never came up. */
export function lookForProblems(): Issue[] {
  const out: Issue[] = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-fit]')) {
    if (!el.offsetParent) continue
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3) out.push({ level: 'fix', where: el.closest<HTMLElement>('[data-target]')?.dataset.target ?? 'text', text: `"${el.textContent}" is cut off. Shorten it.` })
  }
  const solid = [...document.querySelectorAll<HTMLElement>('.scenestage [data-solid]')].map(e => ({ id: e.dataset.solid!, r: e.getBoundingClientRect() }))
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
    if (a.r.left < b.r.right - 2 && b.r.left < a.r.right - 2 && a.r.top < b.r.bottom - 2 && b.r.top < a.r.bottom - 2) out.push({ level: 'fix', where: `${a.id}, ${b.id}`, text: 'These overlap on screen.' })
  }))
  const frame = document.querySelector<HTMLElement>('.scenestage .sealed')
  if (frame && frame.dataset.ready !== 'true') out.push({ level: 'fix', where: 'script', text: 'The handmade scene did not load.' })
  return out
}
