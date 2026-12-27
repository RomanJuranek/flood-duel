# Rules and setup options

## Rules

- The board is a grid of randomly colored cells (squares, hexagons, triangles, rhombi, kites, random Tetris pieces, pentominoes or mixed polyominoes, the aperiodic hat monotile, the mixed tilings octagons + squares and hexagons + squares + triangles, or a never-repeating Penrose rhombus tiling). No same-color connected cluster is larger than a configurable maximum (default 4).
- Player 1 starts in the top-left corner, Player 2 in the bottom-right (reversed when two humans use the two-sided touch layout, so the player with the top palette starts at the top). A start cell owns the same-colored cells connected to it. White dots mark Player 1's cells, black dots mark Player 2's.
- A random board never opens with a player boxed in by the opponent's color: such boards are drawn again.
- On your turn pick a color. Your whole region becomes that color and absorbs every free cell of that color connected to it.
- You cannot pick the color your opponent currently holds.
- The game ends when either player's region has no free cell next to it any more (it can never grow again), when neither player can gain because of each other's colors, or, as a guard against endless passing, when the same position repeats three times without a capture. When a player is walled in, the free cells left on the board go to the other player, who can still reach them. Having more than half of the points does not end the game: the rest can still change the final score. Whoever owns more points wins.
- Bonus cells (a number on the cell) are worth 2-5 points instead of 1: the further from the start corners, the more. They come in mirrored pairs so neither side is favoured; the number of bonuses is set on the setup screen (0, the default, turns them off). The computer values them like any other cell.

## Setup screen

| Option | Range |
|--------|-------|
| Opponent | computer (easy / normal / hard) or human |
| Cell shape (chosen on a picker screen) | squares / hexagons / triangles / rhombi (cubes) / kites / the aperiodic "hat" monotile (one 13-sided tile and its mirror image, a random piece of the real never-repeating tiling) / Tetris pieces / pentominoes / mixed pieces of 3, 4 and 5 squares / octagons + squares / hexagons + squares + triangles / Penrose rhombi (a triangle board gets one extra row when width + height is even, the last one when the height is odd, so both corners are alike). For the mixed tilings, the kites and the hat width × height counts the large cells (hexagons or octagons); for the piece boards it counts unit squares, rounded up to a multiple of 4 for Tetris and of 5 for pentominoes (mixed pieces fit any size, so their cell count is approximate); the setup screen shows the real cell count. Penrose is a fresh random patch every game, so its count is approximate and the two start corners are only roughly equal |
| Width, height | 4–40; by default estimated from the screen of each client ("fit to screen" restores it after a manual change) |
| Colors | 3–8 |
| Max same-color cluster | 1–12 (best effort with few colors, e.g. hexagons or triangles with 3) |
| Bonuses | 0–12, in steps of 2 |

In two-human games on touch devices a second, upside-down palette appears at the top for the opposite player. Settings are remembered in `localStorage`. During a game, keys `1`–`8` pick a color.

## Not included

Online play, sound, undo. The computer always plays Player 2.
