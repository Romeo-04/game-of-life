# The story path, the daily mission and focus

The game says what to do now. The rules compute one next step and up to three daily quests from the events,
and the screens only show them.

Status: Matches the code of the branch `feat/story-path` (2026-12-28).

## Parts

**What are the parts, and which depends on which?**

```mermaid
flowchart LR
  events[("events")] -->|"derive(events, today)"| state["GameState: done, stepsDone, plan"]
  state -->|"nextStep(state)"| step["NextStep window"]
  state -->|"plan"| today["Today: Daily mission"]
  step -->|"Task"| app["App: doTask, finishFocus"]
  today -->|"Task"| app
  app -->|"finishStep, finishQuest, finishBossPart"| events
  app --> focus["useFocus"]
  focus --> device[("localStorage")]
  focus -->|"session"| window["Focus window"]
```

Nothing saves the next step or the mission. Only the focus session is kept outside the events, because it means
nothing on another device.

## Main path

**What happens when the player finishes a step with the clock?**

```mermaid
sequenceDiagram
  actor P as Player
  participant N as NextStep
  participant A as App
  participant U as useFocus
  participant F as Focus
  participant G as useGame
  P->>N: click Start
  N->>A: onFocus({ kind: 'step', id, step })
  A->>U: start(task)
  U->>U: localStorage: task, startedAt, minutes
  A->>F: session, openTask(state, task)
  P->>F: click Finish
  F->>A: onFinish()
  A->>U: stop()
  A->>G: act(finishStep(state, id, step, today, clock))
  G-->>A: step_done event, state before and after
  A->>A: tell("done. Next: ...") from nextStep(after)
```

A task holds ids and no text. `openTask` reads the words from the state each time, so an edit shows at once.

## When it fails

**What happens when another device finishes the same task while the clock runs?**

```mermaid
sequenceDiagram
  participant S as startSync
  participant E as EventStore
  participant G as useGame
  participant A as App
  participant U as useFocus
  S->>E: add([step_done])
  E->>G: subscribe: load all events
  G->>A: new state
  A->>A: openTask(state, session.task) is null
  A->>U: stop()
```

The window closes and nothing is logged twice. If both devices finish the last step without a connection, both
events are kept, and `derive` pays the chapter for the first one only (`questKeys`).

**What happens when the second tap of a double tap comes after the window closed?**

The window is gone, so the browser gives that tap to the page behind it: a quest, or the menu at the foot of a phone.
`App` stops every click that comes within 600 ms after the close (`closedAt`), before a link or React gets it.

## Trace of one real request

The made-up player of the browser tests (`PLAYED` in `e2e/game.ts`) taps Finish on "Choose one topic", step 1 of 4 of
the chapter "Write your first guide" (CHA, 200 XP).

| # | Where | Receives | Does | Returns |
|---|---|---|---|---|
| 1 | `finish` in `src/screens/NextStep.tsx` | a click | `taskOf(next)` gave `{ kind: 'step', id: 'first-guide', step: 0 }` | `onDo(task, area)` |
| 2 | `doTask` in `src/app/App.tsx` | the task, the date | a step changes the button under the finger, so `once` drops a second tap within 600 ms | `walkStep(...)` |
| 3 | `finishStep` in `src/game/actions.ts` | the state, `'first-guide'`, 0 | checks the day, the step and that it is open | a `step_done` event with a copy of the quest |
| 4 | `act` in `src/app/useGame.ts` | the event | derives the state again, shows it, then saves the event | `{ ok, event, before, after }` |
| 5 | `derive` in `src/game/derive.ts` | all events | `steps` of the quest: {} → {0}; the day counts for the streak; `payChapter` sees 1 of 4 and pays nothing | `stepsDone['first-guide']`: [] → [0] |
| 6 | `walkStep` in `src/app/App.tsx` | the outcome | no award, so no scene | the message "Choose one topic: done. Next: List five questions." with Undo |

Underneath: React shows the new state before the event is in IndexedDB. If the save fails, `useGame` keeps the event
and tries again every minute.

Cost: each action derives the state two times, as before. The new work is one pass over the steps of the chapters and
one sort of the daily quests, so it grows with the length of the log and not faster.

## Lifecycle

**Which states can a focus session be in, and what moves it?**

```mermaid
stateDiagram-v2
  [*] --> Running: Start
  Running --> Running: another length, or a reload
  Running --> Up: the time ends
  Up --> Running: 5 more minutes
  Running --> [*]: Finish, Stop or Escape
  Up --> [*]: Finish or Not yet
  Running --> [*]: the task is done or gone
```

Only Finish makes an event. A session that is older than 12 hours is forgotten.

## Why this shape

- Chosen: a chapter is the one-time quest that the game already had, with optional `steps`. The boss is the end of the
  path. Saved games open without a change.
- Lost: a `Goal` object that owns chapters, which own steps. It needs a migration and a second editor for the same facts.
- What would reverse it: a player who works on two goals at the same time, each with its own chapters and boss.
