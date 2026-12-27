# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/); versions follow [SemVer](https://semver.org/).

## [0.8.1] - 2026-12-27

### Fixed
- In the desktop app the board picker showed empty previews the second time it was opened. The previews are now drawn on every open.

## [0.8.0] - 2026-12-27

### Added
- Board shapes: rhombi in three orientations ("cubes"), kites, random Tetris pieces, random pentominoes (12 pieces of 5 squares), random mixed pieces (3, 4 and 5 squares) and the "hat", the 2023 aperiodic monotile: one 13-sided tile that never repeats (built with the published substitution rules, so every board is a valid piece of the tiling, with a random place and orientation each game; any size). A board of Tetris pieces rounds its size up so the squares divide into pieces of 4, pentominoes into pieces of 5; mixed pieces fit any size.
- The board shape is chosen on a picker screen: a grid of small boards instead of a dropdown with names.
- Escher-style tilings (random organic congruent cells in the plane groups p1, p3, p4 and p6, and a hand-drawn "gulls" tile) are in `src/tilings.js` but not offered in the picker yet.

### Changed
- Cell centres are now the true area centre, and a dot or number in a concave cell sits where there is most room.
- Two cells that share several edges (wavy or stepped borders) count as neighbours once.

## [0.7.0] - 2026-12-25

### Added
- Basic telemetry for the online (Docker) deployment: each started and finished game is recorded in a SQLite database with a random game id, timestamps, app version and the game settings. Desktop builds and `npm run dev` contain no telemetry. The endpoint validates everything it stores, is rate limited per client and capped in size, and its container has no internet access.
- A homepage at `/` with a short introduction, a **Play online** button and download links for the desktop apps. They are listed from the files in `dist-native/`, so the section appears only when builds exist.

### Changed
- The game moved to `/play/`; the setup screen has a Home link (not shown in the desktop apps, which open the game directly).
- `scripts/build-native.sh` now writes three versioned files to `dist-native/`: `Flood-Duel-<version>-linux-x86_64`, `Flood-Duel-<version>-x86_64.AppImage` and `Flood-Duel-<version>-windows-x64.zip` (exe and DLL together).

## [0.6.1] - 2026-12-23

### Fixed
- When a player is walled in and the game ends, the free cells left on the board now count for the other player, who could still reach them.
- A random board no longer opens with a player boxed in by the opponent's colour (it could end the game on the first move); such boards are drawn again.

## [0.6.0] - 2026-12-22

### Added
- Desktop apps (Tauri) for Linux, Windows and an AppImage, built in Docker with `scripts/build-native.sh`. They start fullscreen and have a quit button (Esc asks first), and have their own app icon.

### Changed
- Docker files moved to `docker/`, with `scripts/deploy.sh` to build and start the web stack (`PROXY=1` in `.env` replaces `COMPOSE_FILE`).

## [0.5.1] - 2026-12-22

### Fixed
- The shape dropdown on the setup screen was white text on a white background in WebKit browsers (Safari, WebKitGTK); it now has its own dark styling.

## [0.5.0] - 2026-12-22

### Added
- Three new cell shapes: triangles, two mixed tilings (octagons + squares, hexagons + squares + triangles), and a never-repeating Penrose rhombus tiling (a random patch is cut out for every game).
- The shape picker is a dropdown, and the setup screen shows the real cell count.

### Changed
- Boards are now lists of polygons (`src/tilings.js`): adjacency comes from shared edges, start cells are the top-left and bottom-right cells, bonus cells are mirrored through the board centre, and one generic renderer draws any shape. A new tiling only needs a polygon generator.
- Prize cells are renamed bonuses (the "Bonuses" slider) and are off by default; they are only placed in cells big enough to show their number.
- Known limits: a triangle board gets an extra row when width + height is even, and a trihex board when the height is odd, so both corners are alike. Penrose has no point symmetry, so its corners and bonuses are only roughly fair.

## [0.4.3] - 2026-12-22

### Fixed
- The game now also ends when one player is walled in and can never gain again, even if the other player could still capture free cells.

## [0.4.2] - 2026-12-22

### Added
- A player's panel gets a gold tint once they hold more than half of the points (a sure win, the game may still go on).

## [0.4.1] - 2026-12-22

### Changed
- The game no longer ends when a player reaches a majority; it ends when neither player can gain any more points (the three-fold repetition guard stays).

## [0.4.0] - 2026-12-22

### Added
- Prize cells: mirrored pairs of cells worth 2-5 points (more the further from the start corners), shown as numbers. A "Prizes" slider on the setup screen sets how many (0 = off). Scores, the winner and the majority rule count points; the computer plays for them unchanged.

## [0.3.9] - 2026-12-22

### Changed
- Renamed the game from Color Wars to Flood Duel (title, package, compose service/project, GitHub link). Saved settings reset once because the storage key changed.

## [0.3.8] - 2026-12-21

### Added
- App version (from `package.json`) shown next to the GitHub icon on the setup screen.

## [0.3.7] - 2026-12-21

### Added
- `docker-compose.proxy.yml`: optional override that joins the external `proxy` network so a reverse proxy can reach the container as `http://color-wars:8080`.

## [0.3.6] - 2026-12-21

### Added
- Docker Compose stack: multi-stage image (tests and build in Node, served by unprivileged nginx), configurable `PORT` and `BIND` (default localhost only), health check.
- Container hardening: non-root, read-only filesystem, all capabilities dropped, `no-new-privileges`, security headers (CSP, nosniff, no-referrer).
- `vite.config.js` with relative base, so no `--base` flag is needed.

## [0.3.5] - 2026-12-21

### Added
- Fullscreen button on the setup and game screens (hidden where the browser has no Fullscreen API, e.g. iPhone Safari).
- GitHub link, a small icon at the bottom of the setup screen.
- Board width and height are estimated from each client's screen (and re-estimated on resize or rotation) until changed by hand; "fit to screen" restores the estimate.

### Changed
- Setup screen is compact and fits the screen without scrolling on phones (portrait and landscape) and desktop.

## [0.3.4] - 2026-12-21

### Fixed
- In the two-sided touch layout the player with the top palette (Player 2) now starts in the top corner, and Player 1 in the bottom one.

## [0.3.3] - 2026-12-21

### Added
- Two humans on a touch device: a second, upside-down color palette at the top of the screen for the player sitting opposite. Each palette is active only on its player's turn.

## [0.3.2] - 2026-12-21

### Fixed
- Hard computer sometimes passed (re-picked its own color) although it could capture cells. Normal and hard now always capture when a capture is available.

## [0.3.1] - 2026-12-21

### Fixed
- Game could go on although the result was already decided, or loop forever when both players only pass. It now also ends when a player owns more than half of the board, or when the same position occurs three times without a capture.

## [0.3.0] - 2026-12-21

### Added
- Computer opponent (easy, normal, hard), selectable on the setup screen; the computer plays Player 2.
- "Max same-color cluster" setting: the initial board is generated so no connected same-color area exceeds it.

### Fixed
- A start cell now owns the same-colored cells connected to it from the beginning.

## [0.2.0] - 2026-12-20

### Added
- Separate setup screen shown before the game, with sliders, swatch preview and cell count; settings persist.
- Winner dialog with final score, Play again, Change settings and View board.
- Score cards, turn indicator and a share-of-board bar.
- Menu button and "Resume current game".
- Keyboard shortcuts 1–8 for colors.

### Changed
- Responsive layout: the board scales to fit phone and desktop screens in portrait and landscape, crisp on high-DPI displays.
- New dark design with numbered, larger color buttons.

## [0.1.0] - 2026-12-20

### Added
- Two-player hot-seat game: flood-fill color capture, opponent's color forbidden, game ends when nobody can gain.
- Configurable shape (squares or hexagons), board size and number of colors.
- Logic tests.
