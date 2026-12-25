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
  node: station (sign) | card (plain) | note (paper, held by a pin) | block (solid, on a floor seen at an angle),
  edge: transit (rails) | curve | thread (pin to pin, for note) | trail (footpath),
  traveller: train | dot | none,
  turn: slide | fade | zoom | none     how the map changes to another journey; leave it out
  backdrop: [ layers, far to near ],
  ground: { svg, at: { col, row }, size: { cols, rows } },
  tilt: true     the ground is seen at an angle, and the steps stand on it
  floor: { pattern: grid | tiles | dots | waves | plain, color, line }   the endless floor of a tilted map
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
- **The map is flat unless the user asks for perspective**, with `/diorama-3d` or in their own words ("in 3D", "at an angle", "with blocks"). A saved look they ask for keeps its own view. Do not offer to change it more than once.
- **Perspective comes in two ways.** `tilt: true` lays your `ground` down and lets the drawings stand straight on it, each with its title under it: a country with its landmarks, a garden, a town, a factory floor. `node: "block"` does the same and puts every step on a solid block with its title on the front: systems, machines, anything made of parts. Take blocks only when the parts are the point; a place with proper drawings needs none. See "Seen at an angle" below.
- **A loop's ring belongs to the same world as everything else.** By itself it follows `edge`: rails with a signal (transit), a road with a barrier (curve), thread wound once more for each round (thread), a footpath with a gate (trail). Change any part when the place has something better: `line` road, rails, path, thread or none; `marks` arrows, footprints or none; `tags` (what earlier rounds are written on) cards, stones or papers; `gate` barrier, signal, gate or none; `fill` a colour inside the ring, such as a lake, with `ink` for the words on it (4.5:1).
- A single loop can have your own drawing under it: `art`, one `<svg viewBox="0 0 400 400">` whose middle is the ring's middle and in which the ring runs at radius 150. A mill wheel, a clock face, a running track, a pond. Keep the inner 110 plain, for the round and the goal. `spin: true` turns it slowly while a step is worked on. With `ring: { line: "none" }` your drawing is the ring; let it show which way it goes round, clockwise.
- `surface` holds text: panels, plates. `ink` is its text, `muted` its quiet text (both 4.5:1 on it). `onSky` is text straight on the backdrop (3:1 on every sky colour but the last).
- **Changing to another journey is a fade mixed with a short slide**, on every board. Leave `turn` out, and set it only when the user asks for another animation: `fade` alone, `zoom` (the new map comes nearer), or `none`. The same holds for movement in your own drawings and scenes: things fade and slide a little; nothing spins, flips or bounces to make an entrance.
- `accent` is for the one thing to look at now. `part` colours the pictures inside scenes.
- Backdrop colours sit close to each other. The plan is the loudest thing on the board.
- Light, distance and overlap make depth: far layers paler and slower, near ones darker and quicker. Three depths are enough.
- Your own SVG layers are worth the effort: flat shapes, few colours, no text, under 30 KB, drawn at the bottom or the edges so the plan stays clear.

## Seen at an angle

You still place everything on the plain grid with `at`, and the board tilts it. Columns run down to the right, rows down to the left, so a plan of five or six columns by three rows fills a window best. A point `(x, y)` of the grid is seen at `(x - y, (x + y) / 2)`.

- **Drawings are seen from the same angle**: every edge runs two across for one down. In a box of `viewBox="0 -20 138 120"` the foot of the step is at (69, 72), and a point `x` to the right, `y` toward the viewer and `z` up lands at `(69 + x - y, 72 + (x + y) / 2 - z)`. Keep x and y within 34 either way, and z under 80 (60 on a block). Write a small script with functions for a box (light top, front in the colour, darker right side), a roof and a tube, and build everything from them, so all of it looks made by one hand.
- To draw on a wall, use `transform="matrix(1 .5 0 1 x y)"` for the front and `matrix(1 -.5 0 1 x y)` for the right side, with x and y at the left foot of the wall. Windows, arches and signs then sit right by themselves.
- **`ground` is drawn flat, from above**, and the board tilts it with the rest. A cell is 244 by 244 with `tilt`, and 244 by 216 with blocks. A thin darker edge toward the viewer (the shape again, moved the same way right and down) makes a shape on it thick, like a coast with cliffs.
- **The floor has no border.** Do not draw a table, a board or a mat with an edge around the plan. `floor` draws a floor that runs on wherever the person goes and fades into the backdrop: `pattern` is `grid`, `tiles`, `dots`, `waves` or `plain`, `color` is the floor (left out, the backdrop is the floor) and `line` is what is drawn on it. Take a `color` a little lighter than a plain `sky`, and a `line` a little lighter than that. Blocks on a plain sky get a quiet grid by themselves. Hills and skylines do not go with a floor.
- **A `ground` fades out toward its edges** on a tilted map, so draw it larger than the plan, about two columns more on every side, and give the backdrop the colour it should melt into: the sea around a map, the grass around a garden. When it only holds loose things and has no edge of its own, write `fade: false` in it.
- **Small things can stand on the ground**: trees, hills, boats. Inside the ground's SVG, `<g transform="translate(x y) matrix(.5 -.5 1 1 0 0)">` undoes the tilt, and what is in it is seen upright. Keep them away from the steps and their titles.
- **Lines can say something**: `edges: [{ from, to, label: "7 hours" }]` writes it beside the line, where there is room.
- **Real places keep their shape.** For a trip, put each city where it lies on the map, then spread the crowded ones: two titles need 190 across or 200 down between them as seen. Draw the coast to fit those places, and give every city its own landmark.

### From flat to an angle, and back

When the user wants to see the same board the other way, change the look and nothing else: steps, states, lines, notes and scenes stay.

- To an angle: `look: { tilt: true }` or `look: { node: "block" }`. Paper notes on pins do not stand well, so change `note` to `card` and `thread` to `curve` or `trail`. Draw the pictures again from that angle, and the `ground` too, as its cells are deeper there. Hills and skylines look odd behind a tilted floor: a plain `sky` and a `floor` go better.
- To flat: `look: { tilt: false, floor: null, node: "station" }` (or `card`), with a `ground` drawn for cells of 244 by 176, or `ground: null`. Pictures drawn at an angle can stay.
- Then read what the check says. If steps stand too close now, move them with `at`.

### Blocks

- **What a block tells by itself**: it is marked out with dashes until its step begins, then it is solid in the colour of its track, and its right side fills with `progress`. A milestone is dark.
- **`corner` rounds the blocks** together with the panels: 0 is cut sharp, 10 is soft like folded card, 18 is clearly round, 28 is like a bar of soap. When the user asks for rounder or sharper blocks, change only that: `look: { corner: 20 }`.
- **Titles of up to 16 characters** (15 above `corner: 20`) stay on one line and keep the blocks low. One longer title makes every block higher.
- Between blocks, lines run along the grid like planks. Those to the next column are too short for words.
- Tools, scraps and other small things can lie on the floor where no block stands: draw only them in `ground`, with `fade: false`.
- Colours are flat here: a light `surface` for the tops, a dark `ink` for the outlines, and tracks that stay apart from each other and from the ground.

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
