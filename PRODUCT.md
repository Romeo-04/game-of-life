# Product

<!-- impeccable:product-schema 1 -->

Written on 2026-12-25 from `AGENTS.md` and `docs/superpowers/specs/2026-12-16-life-rpg-design.md`, which the
owner approved. Nothing here is new product truth.

## Platform

web

## Users

One player, the owner, who logs their own real tasks. They open the game on a phone or a laptop, finish the
day's quests with one tap each, and close it again. The page must work at 390 px and at 1400 px wide.

## Product Purpose

Game of Life is a Life RPG. The player earns XP and coins for real tasks, levels up four stats (INT, STR,
CHA, WIS) and spends the coins on real rewards. The game must make the player want to come back tomorrow,
and logging a day must take less than one minute.

## Positioning

The player's real tasks become a manhwa in which they are the lead. One original lead character grows
through five arcs, and the whole look of the game changes as the total level grows.

## Operating Context

- The daily ritual: open Today, finish up to three daily quests, a weekly quest and a part of the boss.
  Each finish gives an instant result, and Undo stays for 10 seconds.
- The same game on a phone and a laptop, synced, also offline.
- Screens: Today, Quests (edit quests and the boss), Shop (rewards), Story (arcs, badges, weekly recap),
  Settings.

## Capabilities and Constraints

- Every change is an event. `derive(events, today)` computes the whole game.
- Arcs by total level: First Draft (4 to 7), Blue Edge (8 to 12), Violet Hour (13 to 19), Red Page (20 to
  29), Full Colour (30 and up). An arc changes art, colour, lettering, panel shape and motion. Layout and
  button positions stay the same, so the player never relearns the game.
- Scenes: a quest clear takes 0.7 s and never blocks a tap. A level up takes 3.5 s and can be skipped. An
  awakening takes 8 s, can be skipped and can be replayed. With reduced motion each scene is one still
  image. No scene flashes the whole screen more than twice in one second.
- Not in version 1: other players, push notifications, sound, quest ideas from AI, an app store release.
- Codex makes the art, the arc themes and the scenes. Claude makes the screens, layout, accessibility and
  tests.

## Brand Commitments

- The game is called Chapter, with Life RPG under it.
- All characters and art are original. No existing character, name, logo or quote.
- The repository is public. Code, tests and screenshots use made-up players only.
- Copy is plain, short English.

## Evidence on Hand

- Art for each arc in `public/arcs/{arc}/`: hero, lead, level-up splash and one quest panel per stat.
- Boss art in `public/boss/`.
- A made-up sample game in `src/data/sample.ts`.
- There are no users, reviews or numbers beyond the owner's own play. Do not invent any.

## Product Principles

1. One tap finishes a quest, and the reward shows at once.
2. Growth is visible: the game looks different as the player grows.
3. Never block the player: scenes are short, can be skipped and respect reduced motion.
4. Progress is never lost.
5. Personal data stays private.

## Accessibility & Inclusion

- Touch targets of at least 44 px, a label for every control, and full keyboard use.
- Reduced motion from the device setting or from the switch in Settings.
