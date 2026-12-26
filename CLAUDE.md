# Flood Duel: developer notes

A two-player flood-fill territory game. Plain JavaScript, canvas, Vite; no runtime dependencies. Rules and setup options are in `docs/rules.md`.

## Commands

```sh
npm run dev                          # dev server (no telemetry)
npm test                             # node:test: src/*.test.js and docker/telemetry/*.test.js
npm run build                        # production build into dist/
scripts/deploy.sh                    # web stack in Docker (see docs/deployment.md)
scripts/build-native.sh [target]     # Tauri apps in Docker, into dist-native/ (the homepage lists them)
```

## Layout

- `src/game.js`: pure game logic (flood fill, turn and end rules, bonus cells), no DOM. Everything runs on `g.adj` (graph adjacency) and `g.owner`.
- `src/tilings.js`: board shapes as polygon lists; adjacency is derived from shared edges. `dims()` gives the real columns and rows, `tiling()` the cells.
- `src/ai.js`: computer opponent (easy: random, normal: best immediate gain, hard: 3-ply lookahead). Normal and hard never pass while they can capture.
- `src/main.js`: setup screen, canvas rendering, winner dialog. `src/native.js`: quit button, Esc and window fullscreen, loaded only inside the desktop app. `src/telemetry.js`: game counters, active only when built with `VITE_TELEMETRY=1`.
- `index.html` + `src/home.js`: the homepage at `/` (intro, Play online, downloads read from `/downloads/`). `play/index.html`: the game page at `/play/` with the markup and CSS of all game screens. Vite builds both (`vite.config.js`); the desktop app opens `play/index.html` directly (`src-tauri/tauri.conf.json`).
- `docker/`: web image (`Dockerfile`, `nginx.conf`), the telemetry collector (`telemetry/`), compose files (`docker-compose.proxy.yml` is an optional override) and `tauri/` (one Dockerfile per desktop target).
- `scripts/`: `deploy.sh` (web stack) and `build-native.sh` (desktop apps).
- `src-tauri/`: the Tauri app (Rust shell, window config, icons).

## Game logic to keep in mind

- End rule (`play` in `game.js`): a player who is walled in (`stuck`) ends the game and the free cells go to the other player; also both players unable to gain (`canGain`), or a position seen 3 times with no capture. A majority does not end the game.
- `newGame` redraws a random board until both players can capture at the start. A board passed in explicitly is used as is.
- Start cells are the cells with the smallest and largest x + y. Bonuses come in mirrored pairs (`addPrizes`), only in cells that are large enough to show a number.
- Penrose boards are random per game, so tests on them must not depend on one patch.

## Conventions

- Work on a branch and open a pull request; don't push to `main`. Commit and push when asked, and deploy to production only when asked.
- Versions follow SemVer: a fix is a patch, a feature a minor. Bump `package.json` (use `npm version <v> --no-git-tag-version`, which also updates the lockfile) and add a `CHANGELOG.md` entry in the same PR.
- Every version gets a git tag. After its PR is merged, tag the merge commit on `main` (annotated, `v<version>`, e.g. `git tag -a v0.7.0 -m "Flood Duel 0.7.0" <commit>`) and push the tag. The commit is the one that makes `main` contain that version, which is the code that gets deployed. Tags, deploys and releases happen after the user has merged, never before.
- A GitHub release is made only when there are desktop builds to attach, and when asked: `gh release create v<version> --verify-tag --notes-file <notes> <files from dist-native/>`, with the changelog entry for that version as notes.
- This repo will be public. Keep deployment details out of it: IP addresses, domain names, local paths and the contents of `.env` (it is git-ignored). Use placeholders such as `<your-LAN-IP>` in docs and examples.
- Build and run things in Docker; don't install tooling on the host.
- Test copy of the stack: `PROXY=0 PROJECT=flood-duel-test PORT=9001 scripts/deploy.sh`. Without `PROXY=0` it joins the proxy network under the production name.
- Telemetry exists only in the Docker web build. Desktop builds must stay free of it so they work offline.
