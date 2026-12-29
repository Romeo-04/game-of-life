# The game leads: story path, daily mission, focus

Decided by the owner on 2026-12-28: build all three ways to lead (A, B and C below), and an easier start.
Size: Feature. It adds two events and one field to an existing model.

## Goal

The player opens the game, does what it says, and finishes real goals that way.

Before this change the game kept score, but it did not say what to do next. Today showed every open quest and the
boss with the same weight.

## What the player gets

- **Story path (A).** One-time quests are chapters, in order. A chapter can have small steps. The boss is the end
  of the path. Today shows one **Next step**: the first open step of the first open chapter, then the parts of the
  boss.
- **Daily mission (B).** Each day the game picks up to 3 daily quests: the ones that waited longest. The player can
  still choose others for that day.
- **Focus (C).** Start opens one task and a timer of 5, 15, 25 or 45 minutes. At the end the player finishes the
  task, takes 5 more minutes or stops.
- **An easier start.** The first screen is a menu: Continue my game (log in), New game, Play with the sample. A new
  game asks five short questions: name, goal, chapters, first steps, daily quests. A start with only a name stays.

## Limits

- XP, coins, the streak and reward prices keep their rules. A chapter pays its XP once, with its last step, as the
  boss pays with its last part. A step counts as activity for the streak, as a boss part does. A focus session gives
  no XP and is not saved as an event.
- New sign-ups stay off (the exception to rule 1 in `AGENTS.md`).
- No AI service, no notifications, no new dependency.

## Checks

1. With two open chapters, Today shows the first open step of the first one. Finishing it shows the next step.
2. The last step pays the XP of the chapter once, also when two devices finish it.
3. With 4 daily quests, the one that was left out today is picked tomorrow. The pick does not change during a day.
4. "Do this now" on a later chapter makes it the next step, and Undo takes that back.
5. A focus session goes on after a reload, and Finish logs the task.
6. A new player answers the five questions and sees their own first step on Today.
7. A game saved by the version before this one opens with its chapters in the same order.

## Shape

| Fact | Owner |
|---|---|
| The steps of a chapter | `Quest.steps`, optional, only for a one-time quest |
| A finished step | event `step_done { quest, step }`, a copy of the quest and the place of the step |
| The order of the chapters | the order of `Content.quests`; event `quest_first { questId }` moves one to the front |
| The next step | `nextStep(state)` in `src/game/path.ts`; computed, never saved |
| The mission | `GameState.plan`; computed, unless a `day_planned` event of the same day replaces it |
| A quest logged for yesterday | `quest_done` with `late: true`; it counts for the pick from tomorrow on, so the pick stays the same during a day |
| A running focus session | the device (`localStorage`), because it means nothing on another device |

**The other shape that lost:** a `Goal` object that owns chapters, which own steps. It reads well, but every goal
that exists today is a boss with one-time quests before it. A new object would need a migration of saved games and a
second editor for the same facts.

## Approaches

The owner was shown A (path), B (mission) and C (focus) with A recommended, and chose all three.
