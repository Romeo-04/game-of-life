# Life RPG: design

Status: approved by the owner on 2026-12-16.

## Intent

One player does real tasks and sees them become a manhwa in which they are the lead. The game must
make the player want to come back tomorrow, and logging a day must take less than one minute.

**Goals**
- Finish a quest with one tap and get an instant, satisfying result.
- Use it on a phone and a laptop with the same progress, also when offline.
- Make growth visible: the whole look of the game evolves through five arcs.

**Not in version 1:** other players, push notifications, sound, quest suggestions by AI, an app store
release.

**Failure looks like this:** logging feels like work, an animation blocks the player, progress is
lost, or personal data reaches the public repository.

## Decisions

| # | Decision | Proposed by | State |
|---|---|---|---|
| 1 | Visual direction "Chapter" (prototype D on branch `proto/ui-directions`) | Owner | Decided 2026-12-16 |
| 2 | The look evolves as the total level grows | Owner | Decided 2026-12-16 |
| 3 | Phone and laptop, synced | Owner | Decided 2026-12-16 |
| 4 | Streak bonus stacks to +30% and gives coins | Owner | Decided 2026-12-16 |
| 5 | React, TypeScript, Vite | Owner | Decided 2026-12-16 |
| 6 | Codex makes the art, themes and animations. Claude makes everything else. | Owner | Decided 2026-12-16 |
| 7 | Supabase for login and database, GitHub Pages for hosting | Claude | Approved by the owner 2026-12-16 |
| 8 | Privacy exception (see Privacy) | Claude | Approved by the owner 2026-12-16 |
| 9 | After a missed day the streak number stays, but the bonus is off for the first day back | Claude | Approved by the owner 2026-12-16 |
| 10 | Five arcs and their levels (see Arcs) | Claude | Approved by the owner 2026-12-16 |
| 11 | A planned rest day gives 10 WIS XP | Claude | Approved by the owner 2026-12-16 |

Why 9: a missed day never resets the streak. Without this rule, +30% becomes permanent after 21
active days, and the streak stops mattering.

## Approaches for sync

| Approach | For | Against |
|---|---|---|
| **A. Event log on each device + Supabase (recommended)** | Works offline. Two devices merge without conflicts. Login works from a static site. | One new service. A free project pauses after about a week with little activity. |
| B. Event log + Neon | Same data model. | Its login uses cookies from another domain. Safari can block these, and the usual fix needs a server of our own. |
| C. Save one state file to the server | Least code. | Two offline devices overwrite each other. Progress is lost. |

## How it works

```
tap -> event -> saved on the device -> derive() -> screen + scene
                     |
                     +-> sync when online <-> Supabase
```

- **Everything is an event.** Events are only added, never edited. An undo is a new event.
- **`derive(events, today)` is the whole game.** It is a pure function. It computes XP, levels,
  coins, streak, boss, badges and arc. The same events give the same game on every device.
- **Content is data.** Quests, rewards, boss and badges come from a private file that the player
  imports. The repository holds only a made-up sample.
- **A start needs only a player name** (added 2026-12-17). The own game begins at zero with the quests,
  rewards, badges and boss of the sample. A new name later is one event and keeps the progress.
- **The player can change quests in the game** (added 2026-12-17). A change is one event, so XP that was
  earned before stays the same. A later import of game content replaces all quests.
- **The player can set the boss in the game** (added 2026-12-20). A new boss comes when the last one is
  defeated, or when there is none. The boss in progress can change, but a broken part stays as it is and
  at least one part stays open. Each change is one event.
- **The player can set the rewards in the game** (added 2026-12-21). The whole list changes in one event:
  up to 10 rewards, each with a name and a whole price from 1 to 99,999 coins. The first own rewards can
  come on any day, like a first import. After that, the list changes only on the first day of a month.
  An undone change does not count, so it does not lock the rewards.
- **The player can set the badges in the game** (added 2026-12-22). The whole list changes in one event, on
  any day: up to 12 badges, each with a name of up to 40 characters and a stat. An earned badge stays as it
  is, so its 50 XP cannot come twice.

## Game rules

- Stats: INT, STR, CHA, WIS. Total XP for a level: 0, 100, 250, 450, 700, then +300 per level.
  Total level is the sum of the four stat levels, so a new player starts at 4.
- 1 XP gives 1 coin, bonus included. XP is a whole number: `floor(base * (100 + bonus) / 100)`.
- **Streak:** one streak for the whole game. A day counts when at least one quest or boss part is
  done. The streak number never goes down because of a missed day.
- **Bonus on a day:** +10% from streak 7, +20% from 14, +30% from 21. The count includes that day.
  The bonus is off on the first active day after a gap that has a day without a planned rest.
- **Rest day:** planned for today or later, never for the past. It gives 10 WIS XP without bonus
  when its date arrives. It adds no streak day and breaks nothing.
- **Repeats:** a daily quest counts once per date, a weekly quest once per week (Monday to Sunday), a
  milestone once. If two devices log the same one, the first counts.
- **Quest sizes** (added 2026-12-17): the player picks the XP of a quest from 10, 15, 20 or 25 for a daily
  quest, 150 for a weekly quest, and 100, 200 or 300 for a milestone. An imported quest keeps its own
  size until its repeat changes.
- **Chapter steps** (added 2026-12-28): a milestone is a chapter of the story path and can have up to 8 small
  steps. A step pays no XP. The last step pays the XP of the chapter once. Each step counts as activity
  for the streak, as a boss part does.
- **Daily mission** (added 2026-12-28): the game picks the three daily quests that waited longest. A choice
  of the player counts for that day only. See `2026-12-28-story-path-design.md`.
- **Boss:** its XP arrives when the last part is done, with that day's bonus. The player picks 500, 600, 800
  or 1,000 XP and writes 2 to 5 parts, one for each slab of the art (added 2026-12-20). An imported boss
  keeps its own size and number of parts.
- **Badge:** 50 XP once, to the stat named in the badge, without bonus. The player claims it.
- **Shop:** a purchase needs enough coins. Prices and rewards change only on the first day of a
  month. The first import is always allowed.
- **Late logging:** the player can log for today or yesterday.

## Screens

| Screen | Purpose |
|---|---|
| Today | Status (level, arc, four stats), the next step of the path (added 2026-12-28), the quests of the day as rows (the daily mission, then the weekly quests), the chapters that come later, the boss. Start opens one task with a timer. One tap finishes a quest. Undo stays for 10 seconds. |
| Quests | The boss and every quest in one place: add, edit, remove, and choose up to three daily quests for Today. The one-time quests are the story path, in order, and each can have steps (2026-12-28). Undo stays for 10 seconds. Added 2026-12-17, the boss 2026-12-20. |
| Shop | Rewards as collectible panels. Says how many coins are missing. Sets the rewards, and says when they can change next (added 2026-12-21). |
| Story | Arc gallery (locked arcs are black panels), badges, weekly recap that can be copied as text. Sets the badges (added 2026-12-22). |
| Settings | Login, player name, import content, export a backup, replay scenes, reduce motion. |

Since 2026-12-25 each screen is a set of game windows over the art of the arc, and the lead stands in
that art on Today. `DESIGN.md` at the root of the repository holds the look (decided by the owner on
2026-12-25).

## Arcs: the spectrum

One original lead character grows through five arcs. Each arc changes art, colour, lettering, panel
shape and motion. Layout and button positions stay the same, so the player never has to relearn it.

| Arc | Total level | Look | Motion |
|---|---|---|---|
| 1. First Draft | 4 to 7 | Graphite on dark paper, rough construction lines, unfinished panels | Lines redraw by hand at a low frame rate, eraser smears, the page flickers like a flipbook |
| 2. Blue Edge | 8 to 12 | Black ink, halftone, one electric blue | Blade slashes, speed lines, panels cut open and slide apart |
| 3. Violet Hour | 13 to 19 | Ink turns to living smoke, violet rim light, eyes in the gutters | Panels burn open, smoke follows the finger, the shadow moves on its own |
| 4. Red Page | 20 to 29 | Red on black, broken frames, torn paper, misprinted colour plates | The page cracks like glass, pieces fall with depth, the lead steps out of the frame |
| 5. Full Colour | 30 and up | The comic turns from black to bright full colour, white and gold, painted light | Ink lifts off the page as gold leaf, the camera flies through layered panels |

These levels are a first guess, based on about 800 XP a week: arc 2 after about a week, arc 3 in
week 2 or 3, arc 4 after a month or more, arc 5 after a few months. They are one table in the code,
so they are easy to change.

**Art for one arc (6 images, 30 in total):** hero, level-up splash, and one quest panel for each
stat. Quest panels belong to a stat, not to a quest, so a new quest never needs new art. One more
image, the boss, is shared.

**Three scenes for each arc**

| Scene | When | Limit |
|---|---|---|
| Quest clear | Each quest | 0.7 s, never blocks a tap |
| Level up | A stat gains a level | 3.5 s, skippable |
| Awakening | The player enters a new arc | 8 s, skippable, can be replayed in Story |

**Between the scenes (added 2026-12-17 from the approved prototype).** An arc can also have a page turn
between two screens (0.7 s or less, never blocks a tap) and a trail that follows the finger or the
mouse. With reduced motion there is no page turn and no trail. A scene ends when the player leaves the
screen where it started. The old look stays until the art of the new arc is loaded, but for 4 seconds
at most. After an undo, the awakening of the same arc does not play again until the page is reloaded.

With reduced motion, each scene is one still image. No scene flashes the full screen more than twice
in one second. All characters and art are original.

## Who builds what

| Codex | Claude |
|---|---|
| `src/arcs/{arc}/`: theme, scenes | Game engine, storage, sync, database, login |
| `public/arcs/{arc}/`: images | Screens, layout, accessibility, tests |
| Character sheet and boss image | The contract, the test bench, review of each arc, hosting |

They meet at one contract, `ArcPack`, which a test checks. Claude ports the Blue Edge pack from
prototype D first, so that the screens do not wait for Codex. Codex receives only made-up content. It
never reads `private/`.

## Privacy

The workflow says personal data never goes to an outside service, and rule 1 in `AGENTS.md` keeps
logs in `private/`. Sync needs an exception to both. Proposed text for `AGENTS.md`:

> **Exception to rule 1 (decided by the owner on 2026-12-16).** The player's own events, content and
> login email may be stored in the owner's Supabase project. Limits: only the signed-in player can
> read them, new sign-ups are off, and the name of an employer or an internal work project is never
> entered. Use a code name for these.

- The public page shows only a login screen and the sample player.
- The database key in the page is the public one. Row rules in the database protect the data. The
  secret key is never used in the app.
- The player can export everything as a file. Do not count on backups from the free plan. Settings
  shows the date of the last export.
- The owner types the password. An agent never does.

## Done means

1. The player logs three quests on a phone in less than one minute.
2. The same progress shows on the laptop, also after both were offline.
3. All five arcs pass the contract test, and the owner approved each one on a real screen.
4. A search of the repository finds no personal data.
