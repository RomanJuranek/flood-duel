# Color Wars

A two-player territory game (against the computer or a friend on the same screen) for the browser, a remake of an old Windows Phone game (similar in spirit to Flood-It). Plain JavaScript, canvas rendering, built with Vite.

## Rules

- The board is a grid of randomly colored cells (squares or hexagons). No same-color connected cluster is larger than a configurable maximum (default 4).
- Player 1 starts in the top-left corner, Player 2 in the bottom-right (reversed when two humans use the two-sided touch layout, so the player with the top palette starts at the top). A start cell owns the same-colored cells connected to it. White dots mark Player 1's cells, black dots mark Player 2's.
- On your turn pick a color. Your whole region becomes that color and absorbs every free cell of that color connected to it.
- You cannot pick the color your opponent currently holds.
- The game ends when a player owns more than half of the board, the board is full, neither player can gain a cell, or the same position repeats three times without a capture (both sides just passing). Whoever owns more cells wins.

## Setup screen

| Option | Range |
|--------|-------|
| Opponent | computer (easy / normal / hard) or human |
| Cell shape | squares / hexagons |
| Width, height | 4–40; by default estimated from the screen of each client ("fit to screen" restores it after a manual change) |
| Colors | 3–8 |
| Max same-color cluster | 1–12 (best effort with few colors, e.g. hexagons with 3) |

In two-human games on touch devices a second, upside-down palette appears at the top for the opposite player. Settings are remembered in `localStorage`. During a game, keys `1`–`8` pick a color.

## Development

```sh
npm install
npm run dev       # dev server with hot reload
npm test          # game-logic tests (node:test)
npm run build     # production build into dist/
```

To serve a build on a LAN address (static files, relative asset paths):

```sh
npx vite build --base=./
npx vite preview --host <your-LAN-IP> --port 9000
```

## Layout

- `src/game.js`: pure game logic (grid neighbours, flood fill, turn and end rules), no DOM.
- `src/ai.js`: computer opponent (easy: random, normal: best immediate gain, hard: 3-ply lookahead). Normal and hard never pass while they can capture.
- `src/*.test.js`: tests for the logic and the AI.
- `src/main.js`: setup screen, canvas rendering, winner dialog.
- `index.html`: markup and CSS for all screens.

## Not included

Online play, sound, undo. The computer always plays Player 2.
