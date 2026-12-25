# Telemetry

The Docker deployment counts games. Each started game sends `POST /t` with a random game id, a timestamp, the app version and the settings; a finished game sends a second request with the same id. nginx forwards them to the `telemetry` container (`docker/telemetry/server.js`, no dependencies), which keeps one row per game in SQLite, in the `telemetry` volume.

Table `games`: `id`, `version`, `config` (JSON), `started`, `finished`. No IP address, cookie or other identifier is stored.

## Online only

Telemetry exists only in builds made with `VITE_TELEMETRY=1`, which only `docker/Dockerfile` sets. Desktop apps, `npm run dev` and plain `npm run build` contain none and work offline. Requests are fire and forget; if the collector is down the game is unaffected.

## Reading the data

Copy the database out and open it with `sqlite3`:

```sh
docker cp flood-duel-telemetry-1:/data/telemetry.db /tmp/telemetry.db
sqlite3 -header -column /tmp/telemetry.db "select count(started) started, count(finished) finished from games"
```

Or query inside the container, without a copy:

```sh
docker compose -p flood-duel -f docker/docker-compose.yml exec telemetry node -e "const {DatabaseSync}=require('node:sqlite');console.log(new DatabaseSync('/data/telemetry.db').prepare('select * from games').all())"
```

A game closed before it ends has `finished` empty. A row with no `started` means its start request was rejected or lost, for example from a page left open across a deploy.

## Guarding the endpoint

The endpoint is public, so:

- The collector accepts only the known settings with valid values, and stops at 1 million rows.
- nginx allows 1 request per second per client. The client address comes from `X-Forwarded-For` when the request arrives from a private network. A client on the LAN that reaches the published port directly can forge that header and dodge the limit.
- The collector sits on an internal Docker network with no internet access.

Fake games can still be submitted, so treat the numbers as indicative. Rows are never pruned.
