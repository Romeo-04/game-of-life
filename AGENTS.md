# Game of Life

Game of Life is a Life RPG: one player earns XP and coins for real tasks, levels up four stats (INT,
STR, CHA, WIS) and spends coins on real rewards. It must stay simple: logging a day takes less than
one minute.

## Context

- Game rules, quests, rewards and the player's plan: `private/life-rpg.md`. Read it before you work
  on game logic, content or screens, and before you score a log (`Done:` / `Spent:` lines).
- `private/` is ignored by git, so it exists only in the main checkout, which is the first row of
  `git worktree list`. If the file is missing there, ask the owner for it.
- Stack: React, TypeScript, Vite. Tests: Vitest and Playwright with the installed Chrome.
- Design and plans: `docs/superpowers/`. `src/game/` holds the rules and never reads the clock, the
  network or the screen.
- Commands: `npm run dev` (run), `npm test -- {name}` (narrow check), `npm run e2e -- {name}`
  (browser check), `npm run gate` (full gate: types, lint, unit tests, build, browser tests).

## Authority

Follow `~/agent-workflow/AUTHORITY.md` for who decides, and `~/agent-workflow/WORKFLOW.md` for how a
change ships. Read both before the first action. For this project:

- Act without asking: read, search, edit and commit on a local branch, run tests, make a local
  preview, write in `private/`.
- Ask the owner first: push, open an issue or a pull request, merge, deploy, change the stack, add an
  outside service, change a game rule or a reward price.
- Never: commit personal data or secrets, force-push, invent XP, a log entry or a test result.
- Private data lives in: `private/`
- Source of truth for game rules: `private/life-rpg.md`
- How to write to the owner: plain technical English, short sentences, result first.

## Rules that must never break

Cite these by number. Keep the numbers stable.

1. This repository is public. The player's real name, employer, work projects, dates, logs and save
   files stay in `private/`. Use made-up players in code, tests, screenshots, commits and pull
   requests.
2. Award 1 coin for each 1 XP.
3. A missed day pauses a streak. It does not reset the streak. A planned rest day does not break it.
4. Reward prices change only on the first day of a month.

**Exception to rule 1 (decided by the owner on 2026-12-16).** The player's own events, content and
login email may be stored in the owner's Supabase project. Limits: only the signed-in player can
read them, new sign-ups are off, and the name of an employer or an internal work project is never
entered. Use a code name for these.

## Work process

- Commit prefixes: `feat:`, `fix:`, `docs:`, `chore:`. Write commits and pull requests without AI
  attribution: no co-author trailer and no "Generated with" line.
- The base branch is `main`.
- Exception (2026-12-17, decided by the owner): the pull request for `feat/core-game` may merge without a
  separate human review. This covers that one pull request only.
