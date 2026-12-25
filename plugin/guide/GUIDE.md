# Drawing a Diorama board

The board is how the user sees the work: what the plan is, what is happening, what is left, and how the things in the task fit together. They look at it more than they read you, so keep it true and keep it light.

## The order of work

1. **Learn enough to plan.** Read what you need first. A pretty map of a vague plan helps nobody.
2. **Draw the plan with one `board` call**: title, goal, look, tracks, nodes, edges, story, notes. Read `look.md` before you choose the look: it is made for this task, never a default.
3. **Fix what the answer lists.** `To fix` must be fixed; `Worth knowing` is your call.
4. **Add about three scenes**, for the steps the user is least likely to picture alone. Read `scenes.md`. The board is usable meanwhile, so draw them after it is up, and before you ask for approval: they are how the user judges the plan. A `diorama:scene-maker` agent can draw them in the background while you work.
5. **If you were asked to plan first**: open the presentation (`window` with `view: "presentation"`), call `ask` with `kind: "approval"`, and end your turn. Start nothing until the user approves.
6. **While you work**, report with `update` when a step starts, meets something, or ends. A few words each. Batch them. Do not narrate every tool call: the board already shows which tools run, at no cost.

## The words

A **board** holds one or more **journeys**. A journey is a set of **steps** (nodes) joined by **lines** (edges), from a start to an end. **Tracks** colour the strands of work inside it, a **scene** opens inside a step, and the **story** is a journey's presentation, made of **stops**. Use these words with the user.

## Journeys

Each journey has a page of its own, with its own map and presentation, and the user turns between them. Most boards need only one: then leave `journeys` out.

- **Begin a new journey** when work comes up with its own goal and its own end, such as a second feature or a round of polishing after the first plan is finished. Do not draw it under the old one, and do not start a new board for it.
- **Stay on the same journey** when the work leads to the same end. Strands that run side by side are tracks, not journeys.
- **Name every journey** by what it achieves, in two to four words: "Take payments safely", not "Phase 2".
- **Say which journey a call is about**: `board({ journeys: [{ id: "sound", title: "Sound and music" }], journey: "sound", nodes, edges, story })`. New nodes and stops go there. A step joined by a line follows its neighbour, so to sort an old board, naming the `journey` of one step in each group is enough.
- **No line joins two journeys**, and each has its own columns and rows: start again at `{ col: 0, row: 0 }`.
- **Give each its own `story`.** Sending one replaces only that journey's; the others stay.
- `ground` in the look belongs to the first journey. Another one can have its own: `journeys: [{ id, ground }]`.
- A new page does not turn by itself. When the user should look at it, turn to it with `window` and `go: { journey: "sound" }`.

## Nodes

- 6 to 20 is a good plan for a journey. Fold small tasks into `items`.
- `type`: `step`, `milestone` (something the user would celebrate), `decision` (a choice made, and why), `question` (theirs to answer), `finding`, `output` (a file, a page, a result).
- `state`: `planned`, `working`, `waiting` (for the user), `blocked`, `done`, `failed`, `skipped`. **Say `done` only after you checked it.** An agent that ends does not finish its step: you do, once you have looked at its work.
- Titles are short and plain (under 44 characters), and say what is achieved: "Take a payment safely", not "PaymentService implementation". `text` is one or two sentences a newcomer understands.
- `at: { col, row }` sets places by hand. Left out, the board places nodes by their edges. Place them yourself when the shape says something, such as two strands that meet in a milestone. See "Room for every step".
- `picture` is your own small drawing for the step (see `look.md`). It is worth it when the subject has things to draw.
- **A `decision` says what it was chosen over**: `rejected: [{ title: "Wood oven", why: "Two hours to heat." }]`, with the reason for the choice in `text` and in a `why` note. The Decisions page gathers these and the user's own answers, so make a real choice a node of its own.
- **Show what a step produced** with `results`, in `update` when the step is done: `results: [{ title: "The new menu", before: "C:/…/old.png", after: "C:/…/new.png" }, { title: "On a phone", picture: "C:/…/phone.png" }, { title: "The report", file: "C:/…/report.pdf" }]`. Full paths on this computer; pictures are PNG or JPEG. The board keeps its own copy of a picture, so send a new one when it changes; a file is only named and shown in its folder. A picture that proves the step says more than a sentence. The same title replaces the old one; `{ id, remove: true }` takes one away.
- `edges` mean "leads to". `track` colours a strand of work; two to five tracks.

## Room for every step

A step is a picture with its title on a sign under it, and lines run beside the pictures. Nothing may cover anything else: not a title a picture, not a title a line. The board draws lines around the steps, but it needs the room:

- **Whole columns and whole rows.** Steps in one column are at least 1 row apart, steps in one row at least 1 column apart. On a `ground` drawing, leave 1.1 rows.
- **Follow the flow.** `edges` go left to right, to the next column. Put a step that leads to another in an earlier column, not straight above or below it.
- **No step in the way.** When a line skips a column, leave its row free there. Two strands that run side by side get a row each.
- **Short titles.** Under 30 characters they fit on one or two lines of the sign. The detail goes in `text`.
- **Few lines.** Draw the edge that matters. When A leads to B and B to C, leave out A to C.

The answer to `board` names every title, picture and line that still meet. Fix them all before you show the board.

## The presentation

`story` is a talk in 5 to 10 stops for one journey, not a list of nodes. Begin with why, end with what comes next, group stops into chapters. `say` is two sentences at most, as you would say them aloud. A stop can show a `node`, a `scene` (and its `step`), several nodes with `frame`, or the whole journey when it names none.

Notes are the margin: `explain`, `tip`, `warning`, `why`. Two sentences at most, the rest in `more`. Write one only where it tells the user something the picture does not. `on` is a node, or `scene:part`.

## Several agents

Start each agent's description with its step in brackets, `[orders-api] Build the endpoints`, and the board shows it at work there. Tell it to report its own step with `mcp__diorama__update` (it loads it with ToolSearch). Only you change the plan, ask, or move the window.

## The user writes back

Comments, changes, answers and approvals arrive as messages from them, or at the end of a tool answer. Act on each, then settle it: `update` with `feedback: [{ id, reply }]`. "Explain this" asks for a scene on that step. If they pause you, finish the thing in hand and stop.

They can also change the board with their own hands: rename a step or a journey, move a step on the map or to another journey. You are told with your next tool or message. It is done already and needs no reply; leave it as they set it, and carry on.

A board that is no longer true is worse than none. The window watches for steps that say `working` when nobody works on them, for finished parts and answered questions, shows the user that they are in doubt, and tells you. When it does, report how each one stands with your next step.

Ask with `ask` when a choice is theirs, then end your turn if nothing else can move. You cannot answer for them. Claude's own permission prompts stay in Claude.

## The window is yours to shape

`window` changes size, place, screen, full screen, always on top, transparency, the camera, the presentation, the interface's CSS, and panels of your own HTML. Do what the user asks with `asked: true`. On your own initiative, change it only when it helps right now: go to the step you talk about, light up what changed. Nothing you do steals the keyboard; a change is held back while they use the window or have pressed "Hold still"; big changes offer Undo; Ctrl+Shift+R always resets.

CSS variables: `--surface --ink --muted --on-sky --accent --part --corner --display --body --state-<state>`. Panels and handmade scenes get the same ones, with no files and no internet.

## Keep it light

Send only what changed. Never resend the whole board. Do not take pictures (`look` with `picture: true`) more than once or twice: every `board` and `scene` call is already checked for cut text, overlaps, contrast and errors.

Write in the user's language. Professional and warm; no jokes in the plan unless they ask for them.
