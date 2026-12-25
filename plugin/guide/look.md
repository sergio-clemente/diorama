# The look: made for this task

Two boards should never look alike by accident. The look comes from the world the task lives in: its places, tools, materials, light. Grocery deliveries at dusk became a night transit map with city windows that light up as work gets done. A study of moths might be a naturalist's notebook; a harbour project, the harbour at low tide.

The user can save looks and give one to a board. When they ask for a saved look, start from it with `look: { use: "its name" }`, and add only what differs. Otherwise make a new one.

Choose in this order:

1. **A place and a time of day.** One sentence: "a night bus map over a sleeping city". If it would suit any project, go further into the subject.
2. **Colours from that place.** Four to six, by eye, then checked by the board.
3. **One moment to remember.** The windows that light up; the tide that rises with progress. Everything else stays quiet.

It should be peaceful and pleasant, but not empty: depth, layers, a drawn world. Professional unless the user wants otherwise.

```
look: {
  name, corner: 0-28, pace: 0.5-3 (1 is normal, higher is calmer),
  palette: { surface, ink, muted, onSky, accent, part, states: { working, done, waiting, … } },   hex
  type: { display, body },      overpass hanken bricolage newsreader alegreya youngserif fell gaegu fredoka
  node: station (sign) | card (plain) | note (paper, held by a pin),
  edge: transit (rails) | curve | thread (pin to pin, for note) | trail (footpath),
  traveller: train | dot | none,
  backdrop: [ layers, far to near ],
  ground: { svg, at: { col, row }, size: { cols, rows } },
  ring: { line, marks, tags, gate, fill, ink }     how loops are drawn; left out, it follows `edge`
}
each backdrop layer names its kind:
{ kind: "sky", colors: [top … bottom] }
{ kind: "stars", color, count }            { kind: "sun", color, x, y, size }
{ kind: "clouds", color, y, count }        { kind: "hills", color, height, seed }
{ kind: "water", color, height }
{ kind: "skyline", color, lit, height, seed }   its windows light up with progress
{ kind: "svg", svg: "<svg …>", x, y, width }     your own drawing; x, y, width are 0-1 of the window
                                                 foot: true measures y up from the bottom edge
```
Every layer takes `depth` (0 far and still, 1 moves with the map) and `opacity`.

- `ground` is a drawing the plan stands on: an island, a floor plan, a workbench. It lies on the same grid as the steps (a cell is 244 by 176) and moves with them. Leave it plain where the signs and paths go.
- A step's `picture` takes the place of its mark: a small `<svg viewBox="0 0 138 100">`, standing on the bottom edge. Its title hangs right under it and the lines meet it at its feet, left and right, so keep the drawing inside the box and put no words in it. The bottom right corner (30 by 30) belongs to the state badge. It waits in grey and gains its colours when the work begins. Give one to every step or to none, all drawn by one hand: same line, same light, same few colours. Parts of a map or flow scene take a `picture` too (118 by 78).
- **A loop's ring belongs to the same world as everything else.** By itself it follows `edge`: rails with a signal (transit), a road with a barrier (curve), thread wound once more for each round (thread), a footpath with a gate (trail). Change any part when the place has something better: `line` road, rails, path, thread or none; `marks` arrows, footprints or none; `tags` (what earlier rounds are written on) cards, stones or papers; `gate` barrier, signal, gate or none; `fill` a colour inside the ring, such as a lake, with `ink` for the words on it (4.5:1).
- A single loop can have your own drawing under it: `art`, one `<svg viewBox="0 0 400 400">` whose middle is the ring's middle and in which the ring runs at radius 150. A mill wheel, a clock face, a running track, a pond. Keep the inner 110 plain, for the round and the goal. `spin: true` turns it slowly while a step is worked on. With `ring: { line: "none" }` your drawing is the ring; let it show which way it goes round, clockwise.
- `surface` holds text: panels, plates. `ink` is its text, `muted` its quiet text (both 4.5:1 on it). `onSky` is text straight on the backdrop (3:1 on every sky colour but the last).
- `accent` is for the one thing to look at now. `part` colours the pictures inside scenes.
- Backdrop colours sit close to each other. The plan is the loudest thing on the board.
- Light, distance and overlap make depth: far layers paler and slower, near ones darker and quicker. Three depths are enough.
- Your own SVG layers are worth the effort: flat shapes, few colours, no text, under 30 KB, drawn at the bottom or the edges so the plan stays clear.

## What makes it look careless

Leave out what a machine adds when it has no idea: gradient text, glowing outlines, frosted glass, purple-to-blue washes with no reason, cream paper with a terracotta accent, near-black with one neon colour, labels in capitals above headings, a coloured bar down one side of a card, everything in the same rounded card, code fonts for a "technical" feel, an emoji for an icon.

## Motion

Move something only to say something: where it went, what changed, what is alive.

- Things arrive quickly and settle gently: `cubic-bezier(0.22, 1, 0.36, 1)`, under 300 ms for the interface. Explanations may take longer.
- Nothing grows out of nothing: start at 0.95 with a fade, never at 0.
- Move `transform` and `opacity` only. Loops are slow, few, and only on work in progress.
- What a key press does happens at once.
- Reduced motion keeps the fades and drops the travel.

## Words

Say what a thing does for people, in their words. Sentence case, active verbs, no slogans. An empty place says what to do next.

If `frontend-design`, `emil-design-eng` or `impeccable` skills are installed here, use them for handmade scenes and your own backdrop drawings.
