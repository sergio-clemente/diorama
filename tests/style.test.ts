import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('no two animations share a name: the later one would take the place of the first', () => {
  const names = [...readFileSync('src/renderer/app.css', 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1])
  expect(names.length).toBeGreaterThan(5)
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
})
