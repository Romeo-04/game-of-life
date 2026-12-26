# The game look

Every screen is a set of game windows over the art of the current arc. The scenes of an arc break the
screen apart, so they copy it, and each piece of a scene skips the windows it cannot show.

Status: Matches the code at commit 4ade05c.

## Parts

**What are the parts, and which depends on which?**

```mermaid
flowchart LR
  app["App"] --> scene["Scene"]
  app --> screens["Today, Quests, Shop, Story, Settings"]
  screens --> win["Window (.win)"]
  app --> panels["usePanels"]
  app --> stage["Stage"]
  scene -->|"pack.ambient(layer, signal)"| ambient["arc effect"]
  stage -->|"pack.scenes[kind](stage, data, options)"| levelup["arc levelUp"]
  levelup -->|"pageParts(className, boxes)"| fx["fx.ts"]
  fx -->|"pageCopy(className)"| copy["copy of [data-page]"]
```

Only `Scene` runs an arc effect behind the windows, and only the scenes on the stage copy the page.

## Main path

**What happens when the player finishes a quest that raises a stat level in Blue Edge?**

```mermaid
sequenceDiagram
  actor P as Player
  participant T as QuestRow
  participant A as App
  participant S as Stage
  participant L as edge levelUp
  participant F as fx.ts
  P->>T: click Finish
  T->>A: onFinish(quest, date, sceneArea(button))
  A->>A: perform(finishQuest) then celebrate(outcome, title, area)
  A->>S: play({ kind: 'levelUp', pack, data, label })
  S->>S: showModal()
  S->>L: pack.scenes.levelUp(stage, data, { signal, reduced })
  L->>F: pageParts('edge-piece', 14 boxes)
  F-->>L: 14 copies, each without the windows outside its box
  L->>L: run(): a 3.5 s timeline draws each frame
  L-->>S: the promise ends: at the end, on a skip or on an abort
  S->>S: close()
```

The new state is in the game before the scene starts. The scene only shows it.

## When it fails

**What happens when a scene throws?**

```mermaid
sequenceDiagram
  participant A as App
  participant S as Stage
  participant L as arc scene
  A->>S: play({ kind, pack, data })
  S->>L: pack.scenes[kind](stage, data, options)
  L--xS: throws
  S->>S: console.error(error), stage.replaceChildren()
  S->>S: close()
  S-->>A: resolves as if the scene ended
```

A broken scene never stops the game. The quest is already saved, so only the picture is lost.

**What happens when the screen turns while an arc effect runs?**

```mermaid
sequenceDiagram
  participant O as ResizeObserver
  participant C as Scene
  participant E as arc effect
  O->>C: the layer changed size
  C->>C: wait SETTLE_MS (250 ms) of one size
  C->>E: controller.abort(), the layer is emptied
  C->>E: start(): pack.ambient(layer, signal)
```

An effect measures the screen once, so it starts again at the new size. A layer with no size (under a
level-up) keeps its effect.

## Trace of one real request

The made-up player of the browser tests (`PLAYED` in `e2e/game.ts`, INT 435 XP) taps Finish on
"Read 20 pages" (INT, 15 XP, daily) at 1400 × 900.

| # | Where | Receives | Does | Returns |
|---|---|---|---|---|
| 1 | `src/screens/Today.tsx:124` | a click on Finish | `QuestRow` calls its `onFinish` | nothing |
| 2 | `src/screens/Today.tsx:41` | the click event | `sceneArea(button, ROW_SCENE)` gives the row's box on the screen | `props.onFinish(quest, date, area)` |
| 3 | `src/app/App.tsx:300` | the quest, today's date, the area | not a milestone, so `finish()` runs now | nothing |
| 4 | `src/app/App.tsx:124` `perform` | `finishQuest` | `game.act` adds one `quest_done` event and derives the new state | `Outcome`: INT 435 → 450 XP |
| 5 | `src/app/App.tsx:95` `celebrate` | the outcome | tells "+15 XP and coins", flies the coins, `sceneData` gives INT level 3 → 4 | awaits the stage |
| 6 | `src/stage/Stage.tsx:39` `play` | `kind: 'levelUp'`, the Blue Edge pack | stops a running scene and opens the dialog. CSS hides the live page under it | awaits the scene |
| 7 | `src/arcs/edge/levelup.ts:18` `levelUp` | the stage, the scene data | five cuts slice the screen into 14 pieces | a promise |
| 8 | `src/arcs/fx.ts:94` `pageParts` | `'edge-piece'`, 14 boxes | measures the 3 live windows once, makes 14 `pageCopy` clones, and in each clone gives a window outside the box (plus 64 px) its live height and `content-visibility: hidden` | 14 frames |
| 9 | `src/arcs/run.ts:21` `run` | the timeline | plays it, and ends on complete, on a skip, or 1 s after its length | resolves |
| 10 | `src/stage/Stage.tsx` | nothing | `box.close()` | the page shows INT level 4 |

Underneath: React renders the new state before the scene starts. The clones get their style and layout at
the first read of a size after they are in the page (`paper()` in step 7), inside the task of the tap. A
window with `content-visibility: hidden` skips the style and layout of everything inside it, but still
draws its own box and shadow. Each piece is its own layer (`will-change: transform`), so moving it needs no new
layout or paint.

Cost: one copy for each piece, so the work grows with the number of pieces times the windows each piece
shows. Measured on 2026-12-26 (median of five runs, longest frame in the first 800 ms after the tap):
285 ms on desktop and 229 ms on a phone, against 264 ms and 229 ms with the look before the game look.

## Why this shape

- Chosen: copies of the real page (`pageCopy`), because the pieces must look exactly like the screen, in
  every arc and on every screen.
- Chosen: skip by window, because the grids give a window its width, so its live height is enough to keep
  every other window in place.
- Rejected: skipping the content of every window in every copy. It was the fastest (about 190 ms), but the
  pieces showed empty windows.
- Rejected: warming or pooling the shaders (tried 2026-12-19). The stall stayed the same.
- This would change if a window took its width from its content, as in a flex row. Then the skip would need
  the live width as well.

## Easy to get wrong

- `pageParts` measures the live windows before the first copy is in the page. A measure after that would
  lay out every copy.
- A copy has `animation: none`, so a window that is still opening is not where its copy will be.
  `pageParts` never skips such a window.
- A copy's windows are matched to the live ones by their order, so nothing may add or remove a window in a
  copy before the skip.
- The live page under the stage is hidden, not removed (`body:has(.stage[open])` in `src/styles.css`), so
  its layout stays valid for the measure.
