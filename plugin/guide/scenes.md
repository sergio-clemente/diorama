# Scenes: the inside of a step

A scene explains one idea by showing it. Ask: what would I draw on a napkin? Then send `scene` with `{ node, scene: { id, kind, title, text, steps, … } }`. Titles are plain; `text` is one or two sentences.

**Show the real thing**: real service names, real files, real numbers. If a number is a target or a guess, say so.

`steps: [{ title, text, focus: [ids], send: [ids] }]` makes a scene play like a short talk. `focus` lights parts, `send` moves something along links. Three to six steps. Start with the whole, then follow one thing through it.

| To explain | Kind | Give it |
| --- | --- | --- |
| How parts are connected and what travels between them | `map` | `parts`, `links`, `groups` |
| One path from start to end | `flow` | `parts`, `links` |
| Who says what to whom, in order | `sequence` | `actors`, `messages` |
| Files, folders, any hierarchy | `tree` | `root` |
| What changes | `compare` | `before`, `after` |
| When things happen | `timeline` | `bars`, `unit` |
| What a person will see | `mockup` | `frame`, `blocks` |
| Amounts | `chart` | `chart`, `labels`, `series`, `unit` |
| An idea with a shape or a behaviour of its own | `handmade` | `html` |

```
map / flow
  parts:  { id, title, kind, text, group, at: { col, row }, scene, state, picture }
          kind: client gateway service queue database file external page person function
  links:  { from, to, label, kind }      kind: call (solid) event (dotted) data (thick)
          a link's id is "from--to"; use it in steps' `send`
  groups: { id, title }                  a frame around the parts that name it
sequence
  actors:   { id, title, kind }          up to 8
  messages: { id, from, to, label, kind }   kind: call event reply; use ids in `send`
tree
  root: { name, text, state, children: [ … ] }
compare
  before / after: { title, items: [text] }
timeline
  bars: { id, title, start, end }        numbers, in `unit`; clock: true when they are hours of a day (25 is 01:00)
mockup
  frame: phone | browser
  blocks: { id, kind, label, items, note }   kind: bar title text button image input list map tabs row
chart
  chart: bar | line, labels: [text], series: [{ name, values, color }], unit
```

A part of a map can hold a scene of its own (`scene: "<id>"`), up to three deep. Send the inner scene as well, without `node`.

Up to nine parts read well. Rows and columns are about 240 by 180 pixels; leave the middle of a line free for its label.

## Handmade scenes

Use one when moving, pressing or comparing something is the explanation: a queue that fills, a lens that bends light, a lock two people reach for. One idea, one thing to touch.

- `html` is a fragment: `<style>`, markup, `<script>`. It runs sealed: no files, no internet, no libraries. Put everything in it.
- Fill the frame (`height: 100%`), and draw with SVG and a `viewBox`, so it fits any window. Text at least 14 px once drawn.
- Use the board's colours and fonts: `var(--surface) var(--ink) var(--muted) var(--on-sky) var(--accent) var(--part) var(--display) var(--body)`. The background is the board's sky: put text on a `var(--surface)` panel, or colour it `var(--on-sky)`.
- Anything to press is a `<button>`, or has `tabindex="0"`, a `role` and a key handler.
- Follow the scene's steps if it has them: `addEventListener('step', e => show(e.detail))`, counted from 0.
- Honour `@media (prefers-reduced-motion: reduce)`.
- If the check still finds faults after your second try, send a ready-made kind instead.
