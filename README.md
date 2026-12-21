# Color Wars

A two-player, hot-seat territory game for the browser, a remake of an old Windows Phone game (similar in spirit to Flood-It). Plain JavaScript, canvas rendering, built with Vite.

## Rules

- The board is a grid of randomly colored cells (squares or hexagons).
- Player 1 starts in the top-left corner, Player 2 in the bottom-right. White dots mark Player 1's cells, black dots mark Player 2's.
- On your turn pick a color. Your whole region becomes that color and absorbs every free cell of that color connected to it.
- You cannot pick the color your opponent currently holds.
- The game ends when the board is full or neither player can gain a cell. Whoever owns more cells wins.

## Setup screen

| Option | Range |
|--------|-------|
| Cell shape | squares / hexagons |
| Width, height | 4–40 |
| Colors | 3–8 |

Settings are remembered in `localStorage`. During a game, keys `1`–`8` pick a color.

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
- `src/game.test.js`: tests for the logic.
- `src/main.js`: setup screen, canvas rendering, winner dialog.
- `index.html`: markup and CSS for all screens.

## Not included

No computer opponent, online play, sound or undo.
