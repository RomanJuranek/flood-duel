# Flood Duel

A two-player territory game for the browser and the desktop: against the computer, or a friend on the same screen. It is a remake of an old Windows Phone game, in the spirit of Flood-It.

Pick a color each turn. Your region turns that color and swallows every adjacent cell of that color. You can't pick the color your opponent holds. Whoever owns more points when nobody can grow any more wins.

## Run it

```sh
npm install && npm run dev    # development server
scripts/deploy.sh             # web version in Docker: http://localhost:9000 (homepage; the game is at /play/)
scripts/build-native.sh all   # desktop apps (Linux, Windows, AppImage) into dist-native/
```

## Docs

- [Rules and setup options](docs/rules.md)
- [Deployment (Docker, reverse proxy)](docs/deployment.md)
- [Telemetry](docs/telemetry.md)
- [Desktop apps](docs/desktop.md)
- [Changelog](CHANGELOG.md)
- [Developer notes](CLAUDE.md): layout, commands and conventions

## License

[MIT](LICENSE)
