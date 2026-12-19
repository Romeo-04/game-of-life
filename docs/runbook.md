# Runbook

How the game goes live, and what to do when something goes wrong. The game runs at
`https://romeo-04.github.io/game-of-life/`.

## How a release works

`.github/workflows/deploy.yml` runs on each pull request and on each push to `main`.

1. It runs `npm run gate`: types, lint, unit tests, build and browser tests.
2. It builds the game again with the sync settings from the repository variables
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Without them the game has no sync, and
   Settings says so.
3. It searches the build for a secret key and for the personal terms in the repository secret
   `PRIVATE_TERMS`, one term per line. A match stops the release. The log names the file and the
   number of the term, never the term.
4. On `main` only, it publishes the build on GitHub Pages.

A pull request runs steps 1 to 3 and publishes nothing.

### Set up once

1. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. Settings → Secrets and variables → Actions → Variables: add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` when the Supabase project exists. The publishable key is public
   by design. The secret key never goes into the repository, a variable or the build.
3. Settings → Secrets and variables → Actions → Secrets: add `PRIVATE_TERMS` with the player's real
   name, the employer and the names of work projects, one per line.

To run the same search on this computer, put the terms in `private/terms.txt` (ignored by git), then run
`npm run build` and `node scripts/scan-build.mjs`.

## Undo a release

The live game is always the last good build of `main`.

- **Fast:** Actions → "Gate and deploy" → open the run of the last good release → **Re-run all
  jobs**. That publishes that commit again. The next push to `main` replaces it.
- **Lasting:** revert the merge on `main` (`git revert -m 1 {merge commit}`), push, and let the
  workflow publish. Never force-push `main`.

The players' data does not change with a release: it is on each device and in Supabase. An old
version of the game reads the same events.

## Restore a backup

A backup is a file with the whole history of a game: Settings → Backup → **Export a backup**.

1. Open the game on the device. Log in first if the game uses sync.
2. Settings → Backup → **Import a backup**, and choose the file.
3. The game says how many events the backup has. Events that the game already has are not added
   twice, so a backup can be imported more than once.

A backup of the sample game does not replace a game of the player's own.

## Wake a paused Supabase project

A free project pauses after a week without use. The game keeps working: it saves every step on the
device, and Settings says that the server cannot be reached.

1. Open the Supabase dashboard and choose the project.
2. Choose **Restore project** and wait until it says it is running. This can take a few minutes.
3. Open the game and choose Settings → Sync → **Sync now**. The steps that waited on the device go up.

If the project was deleted, create a new one, apply `supabase/migrations/`, add the player again with
sign-ups off, put the new URL and publishable key in the repository variables, and run the workflow.
Then import a backup on one device and sync.
