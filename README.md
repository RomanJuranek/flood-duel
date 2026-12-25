# Flood Duel

A two-player territory game (against the computer or a friend on the same screen) for the browser, a remake of an old Windows Phone game (similar in spirit to Flood-It). Plain JavaScript, canvas rendering, built with Vite.

## Rules

- The board is a grid of randomly colored cells (squares, hexagons, triangles, the mixed tilings octagons + squares and hexagons + squares + triangles, or a never-repeating Penrose rhombus tiling). No same-color connected cluster is larger than a configurable maximum (default 4).
- Player 1 starts in the top-left corner, Player 2 in the bottom-right (reversed when two humans use the two-sided touch layout, so the player with the top palette starts at the top). A start cell owns the same-colored cells connected to it. White dots mark Player 1's cells, black dots mark Player 2's.
- On your turn pick a color. Your whole region becomes that color and absorbs every free cell of that color connected to it.
- You cannot pick the color your opponent currently holds.
- The game ends when either player's region has no free cell next to it any more (it can never grow again), when neither player can gain because of each other's colors, or, as a guard against endless passing, when the same position repeats three times without a capture. Having more than half of the points does not end the game: the rest can still change the final score. Whoever owns more points wins.
- Bonus cells (a number on the cell) are worth 2-5 points instead of 1: the further from the start corners, the more. They come in mirrored pairs so neither side is favoured; the number of bonuses is set on the setup screen (0, the default, turns them off). The computer values them like any other cell.

## Setup screen

| Option | Range |
|--------|-------|
| Opponent | computer (easy / normal / hard) or human |
| Cell shape | squares / hexagons / triangles / octagons + squares / hexagons + squares + triangles / Penrose rhombi (a triangle board gets one extra row when width + height is even, the last one when the height is odd, so both corners are alike). For the mixed tilings width × height counts the large cells; the setup screen shows the real cell count. Penrose is a fresh random patch every game, so its count is approximate and the two start corners are only roughly equal |
| Width, height | 4–40; by default estimated from the screen of each client ("fit to screen" restores it after a manual change) |
| Colors | 3–8 |
| Max same-color cluster | 1–12 (best effort with few colors, e.g. hexagons or triangles with 3) |

In two-human games on touch devices a second, upside-down palette appears at the top for the opposite player. Settings are remembered in `localStorage`. During a game, keys `1`–`8` pick a color.

## Development

```sh
npm install
npm run dev       # dev server with hot reload
npm test          # game-logic tests (node:test)
npm run build     # production build into dist/
```

Builds use relative asset paths (`vite.config.js`), so `dist/` works from any URL path or static host.

## Docker

```sh
scripts/deploy.sh                               # build and (re)start: http://localhost:9000 (this machine only)
BIND=<your-LAN-IP> scripts/deploy.sh            # share on a LAN address (or 0.0.0.0 for all interfaces)
PORT=8080 scripts/deploy.sh                     # other port
docker compose -p flood-duel -f docker/docker-compose.yml down
```

The image builds in two stages (Node runs the tests and `vite build`, nginx serves `dist/`). `PORT` (default 9000) and `BIND` (default 127.0.0.1) can also go in a `.env` file in the repo root, see `.env.example` (variables set in the environment win over `.env`). `PROJECT` names the compose project (default `flood-duel`), so a second copy can run next to the first: `PROJECT=flood-duel-test PORT=9001 scripts/deploy.sh`. The container restarts unless stopped and has a health check.

Behind Nginx Proxy Manager (or another proxy on the external Docker network `proxy`): set `PROXY=1` in `.env`, run `scripts/deploy.sh`, then forward the proxy host to `http://flood-duel:8080` (scheme http, no websockets needed) and request a Let's Encrypt certificate there.

Security: the game is static files (settings stay in the browser's `localStorage`), plus the telemetry collector below. The web container runs nginx as a non-root user with a read-only filesystem, no Linux capabilities and `no-new-privileges`, and sends CSP, `nosniff` and `no-referrer` headers. It serves plain HTTP with no authentication; put a TLS reverse proxy in front before exposing it beyond a trusted network. Note that Docker-published ports bypass host firewalls such as ufw, so `BIND` is the real access control.

## Telemetry

The Docker deployment counts games. Each started game sends `POST /t` with a random game id, a timestamp, the app version and the settings; a finished game sends a second request with the same id. nginx forwards them to the `telemetry` container (`docker/telemetry/server.js`, no dependencies), which keeps one row per game in SQLite, in the `telemetry` volume:

```sh
docker compose -p flood-duel -f docker/docker-compose.yml exec telemetry node -e "const {DatabaseSync}=require('node:sqlite');console.log(new DatabaseSync('/data/telemetry.db').prepare('select count(started) started, count(finished) finished from games').get())"
```

Table `games`: `id`, `version`, `config` (JSON), `started`, `finished`. No IP address, cookie or other identifier is stored. Telemetry exists only in builds made with `VITE_TELEMETRY=1`, which only `docker/Dockerfile` sets: desktop apps, `npm run dev` and plain `npm run build` contain none and work offline. Requests are fire and forget; if the collector is down the game is unaffected. The endpoint is public, so it is guarded: the collector accepts only the known settings with valid values and stops at 1 million rows, nginx allows 1 request per second per client (the client address comes from `X-Forwarded-For` when the request arrives from a private network), and the collector sits on an internal Docker network with no internet access. Fake games can still be submitted, so treat the numbers as indicative.

## Desktop apps

The same game as a small native app ([Tauri](https://tauri.app), system WebView). It starts fullscreen and has a quit button (Esc asks first). Everything is built in Docker, so nothing is installed on the host:

```sh
scripts/build-native.sh [linux|windows|appimage|all]    # results in dist-native/
```

- `linux`: a 3 MB binary that needs the system WebKitGTK (`libwebkit2gtk-4.1`).
- `windows`: `flood-duel.exe` plus `WebView2Loader.dll`, which must stay next to it. It needs the WebView2 runtime (preinstalled on current Windows 10/11).
- `appimage`: about 93 MB with WebKitGTK and GTK bundled. It still expects `libfribidi` and `libasound` from the system, which any desktop has.

## Layout

- `src/game.js`: pure game logic (flood fill, turn and end rules, bonus cells), no DOM.
- `src/tilings.js`: board shapes as polygon lists; adjacency is derived from shared edges.
- `src/ai.js`: computer opponent (easy: random, normal: best immediate gain, hard: 3-ply lookahead). Normal and hard never pass while they can capture.
- `src/*.test.js`: tests for the logic and the AI.
- `src/main.js`: setup screen, canvas rendering, winner dialog. `src/native.js`: quit button, Esc and window fullscreen, loaded only inside the desktop app.
- `index.html`: markup and CSS for all screens.
- `docker/`: web image (`Dockerfile`, `nginx.conf`), the telemetry collector (`telemetry/`), compose files (`docker-compose.proxy.yml` is an optional override) and `tauri/` (one Dockerfile per desktop target).
- `scripts/`: `deploy.sh` (web stack) and `build-native.sh` (desktop apps).
- `src-tauri/`: the Tauri app (Rust shell, window config, icons).

## Not included

Online play, sound, undo. The computer always plays Player 2.
