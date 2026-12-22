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
docker compose up -d --build                    # http://localhost:9000 (this machine only)
BIND=<your-LAN-IP> docker compose up -d         # share on a LAN address (or 0.0.0.0 for all interfaces)
PORT=8080 docker compose up -d                  # other port
docker compose down
```

The image builds in two stages (Node runs the tests and `vite build`, nginx serves `dist/`). `PORT` (default 9000) and `BIND` (default 127.0.0.1) can also go in a `.env` file, see `.env.example`. The container restarts unless stopped and has a health check.

Behind Nginx Proxy Manager (or another proxy on the external Docker network `proxy`): set `COMPOSE_FILE=docker-compose.yml:docker-compose.proxy.yml` in `.env`, run `docker compose up -d`, then forward the proxy host to `http://flood-duel:8080` (scheme http, no websockets needed) and request a Let's Encrypt certificate there.

Security: the game is static files with no backend and no stored data (only settings in the browser's `localStorage`). The container runs nginx as a non-root user with a read-only filesystem, no Linux capabilities and `no-new-privileges`, and sends CSP, `nosniff` and `no-referrer` headers. It serves plain HTTP with no authentication; put a TLS reverse proxy in front before exposing it beyond a trusted network. Note that Docker-published ports bypass host firewalls such as ufw, so `BIND` is the real access control.

## Layout

- `src/game.js`: pure game logic (grid neighbours, flood fill, turn and end rules), no DOM.
- `src/ai.js`: computer opponent (easy: random, normal: best immediate gain, hard: 3-ply lookahead). Normal and hard never pass while they can capture.
- `src/*.test.js`: tests for the logic and the AI.
- `src/main.js`: setup screen, canvas rendering, winner dialog.
- `index.html`: markup and CSS for all screens.
- `Dockerfile`, `docker-compose.yml`, `docker-compose.proxy.yml`, `nginx.conf`: container stack (the proxy file is an optional override).

## Not included

Online play, sound, undo. The computer always plays Player 2.
