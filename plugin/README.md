# Diorama

A living picture of what Claude is planning and doing. Type `/diorama` and a window opens with the plan as an illustrated map, made for your task. It moves as the work moves.

- **Overview** shows the whole plan, what is happening now, what is left, and what needs you.
- **Presentation** walks you through it stop by stop, with Claude's notes in the margin. Use the arrow keys, or press play.
- **Journeys** keep separate work apart. When a board has more than one, each has its own page, map and presentation. Pick one from the signs at the top left, or press `Shift` with the left or right arrow.
- **Atlas** shows every journey at once, and **Decisions** gathers what was chosen, why, and what was not. They appear by themselves when there is something to show.
- **Loops** show work that goes round: a ring with the round it is in, what ends it, and how the earlier rounds went. Press the middle to read about each one.
- **Calendar** shows due dates, runs that repeat and what came of them. It appears when the plan has dates. Diorama only shows them: it starts nothing, and hears of a run only while its window is open.
- **Scenes** open inside a step and explain it: how services talk to each other, what is in a file tree, what changes for the people who use it. You can go inside a part of a scene, too.
- **Since you last looked.** When you come back, the board shows which steps changed and can play back how it happened. **Replay** goes through the whole work.
- **It stays honest.** A step that says "Working" while nobody works on it is marked, and Claude is reminded to say how it stands.
- **Change it yourself.** Rename steps and journeys, press **Arrange** to drag steps, or send a step to another journey. Claude is told, and leaves it as you set it. `Ctrl+Z` takes it back.
- **See what came out.** A step can carry its results: screenshots, before and after with a slider, and files.
- **Listen.** Press the speaker in the presentation to have it read aloud, or turn on soft sounds for finished steps. Both are off until you want them.
- **Keep it and share it.** The menu at the top right saves the board as a picture, a PDF of the presentation, or one web page that opens anywhere. It also keeps a look you like, for other boards.
- **You can answer back.** Comment on a step, answer a question, approve the plan, ask for an explanation, pause.

## Use

| Type | What happens |
| --- | --- |
| `/diorama <task>` | Claude plans the task, draws it and waits for your approval before starting. |
| `/diorama` | Claude turns the work in this conversation into a board, without stopping it. |
| `/diorama-3d <task>` | The same as `/diorama <task>`, with the map in perspective. |
| `/diorama-3d` | Shows the board you have in perspective, or makes one of the work in this conversation. |

The map is flat unless you ask for perspective. To go back, tell Claude: "make it flat again".

Closed the window? The small **Open Diorama** under the message box brings it back, with the same board. (In the terminal and in VS Code it stands above the box.) It is there once the conversation has a board, also after you resume it later.

In the window: drag to move, scroll to zoom, `1` overview, `2` presentation, `F` see everything, `/` or `Ctrl+F` find a step, `Esc` back, `F11` full screen, `Ctrl+Shift+M` small window, `Ctrl+Shift+R` put the interface back to normal.

The shelf (the button at the top left) keeps your boards: rename them, put them away or delete them there. Six examples are on it: a software project as a night transit map, a study as a naturalist’s journal, a festival as an island, a bakery that tries its bread again until people like it, a photo archive moving house as a paper model, and a month around Europe on a tilted map.

You can ask Claude to change the window too: "put it on my second screen", "make it bigger", "hide the mini-map", "calmer colours".

## What it needs

- Claude Code running on your own computer. A cloud session cannot open a window.
- Node.js 22 or later.
- Electron, which draws the window. The first time, Diorama tells you the size (about 120 MB to download) and waits for you to type `/diorama install`.

## What it does with your work

Everything stays on this computer. Boards are saved in `.diorama` in your home folder. The window listens only on this computer, with a secret that changes at every start, and cannot load anything from the internet. Drawings that Claude writes by hand run sealed: no files, no network. Pictures shown as results are copied into the same folder, and go when their step no longer shows them or you delete the board. Reading aloud uses only the voices on this computer; if it has none for a board's language, your system settings can add one. A web page you save holds the plan, scenes, notes, pictures and answered questions, but not your comments, the session, the agents or where files are; look it over before you share it. Live events carry the kind of work and a file's name, never its content.

On Windows, Diorama adds itself to the Start menu, because Windows takes the name and icon of its notifications from there. To remove everything it keeps, delete the `.diorama` folder and that entry.

Until you type `/diorama` or `/diorama-3d`, the plugin does nothing and adds nothing to Claude's context. Claude asks for permission as it always does; Diorama never answers for you.

Tested on Windows 11. macOS and Linux should work but have not been tried.

## Credits

See [NOTICE.md](NOTICE.md).
