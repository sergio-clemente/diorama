# Diorama

See what Claude is planning and doing, as a living illustrated map. Diorama is a plugin for [Claude Code](https://claude.com/claude-code): type `/diorama`, and a window opens with the plan drawn in a look made for your task. It moves as the work moves, and you can answer back.

![The overview: a plan for a grocery delivery service, drawn as a transit map over a city at dusk](docs/overview.png)

**Present it.** Walk through the plan stop by stop, with Claude's explanations.

![The presentation: two ways for services to work together, side by side](docs/presentation.png)

**Look inside a step.** Scenes show how things work: who talks to whom, what is in the files, what changes.

![A scene: one order travelling between services through an event bus](docs/scene.png)

**Every board has its own world.** The look comes from the task. A study becomes a naturalist's journal, and a festival becomes an island whose landmarks gain their colours as the work gets done.

![A research study as a journal: pinned cards, ink drawings and threads](docs/journal.png)

![A festival plan as an island, each step a landmark](docs/island.png)

**Or it can be seen at an angle.** A trip becomes a relief map with a landmark in every city.

![A month around Europe by train, as a tilted map with landmarks](docs/europe.png)

Steps can also be solid blocks. Here a photo archive moves house as a paper model, and what is not built yet is only marked out.

![Moving a photo archive, as paper blocks on a cutting mat](docs/blocks.png)

**Work that goes round is drawn round.** A loop shows the round it is in, what ends it, and how the earlier rounds went. The ring belongs to the board's world: a road, rails, wound thread, a path round a lake, or Claude's own drawing.

![A bakery baking the same bread again until nine of ten people like it, drawn as a ring](docs/loop.png)

## Install

In Claude Code in a terminal:

```
/plugin install diorama --marketplace sergio-clemente/diorama
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace**, and enter `sergio-clemente/diorama`. Then add the plugin.

You need [Node.js](https://nodejs.org) 22 or later. The window is drawn by Electron: the first time you type `/diorama`, it tells you the size (about 120 MB to download) and waits for you to type `/diorama install`.

## Use

| Type | What happens |
| --- | --- |
| `/diorama <task>` | Claude plans the task, draws it and waits for your approval before starting. |
| `/diorama` | Claude turns the work in this conversation into a board, without stopping it. |
| `/diorama-3d <task>` | The same as `/diorama <task>`, with the map in perspective. |
| `/diorama-3d` | Shows the board you have in perspective, or makes one of the work in this conversation. |

The map is flat unless you ask for perspective. To go back, tell Claude: "make it flat again".

[The plugin's guide](plugin/README.md) has the keys, what you can ask for, and what happens with your data: everything stays on your computer.

Tested on Windows 11. macOS and Linux should work but have not been tried.

## Work on it

```
npm install
npm run build     # builds the window into plugin/app, which is part of the repository
npm start         # opens the window with the example board
npm test
npm run e2e       # drives the real window
claude --plugin-dir ./plugin
```

The icon is drawn in `src/icon`; `node tools/icon.mjs` makes its files.

Commit `plugin/app` together with the source it was built from: it is what people install.

## Licence

[MIT](LICENSE). Credits are in [NOTICE.md](plugin/NOTICE.md).
