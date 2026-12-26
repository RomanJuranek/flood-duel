# Deployment

The web version runs in Docker: nginx serves the built game, and a small collector container records [telemetry](telemetry.md).

```sh
scripts/deploy.sh                               # build and (re)start: http://localhost:9000 (this machine only)
BIND=<your-LAN-IP> scripts/deploy.sh            # share on a LAN address (or 0.0.0.0 for all interfaces)
PORT=8080 scripts/deploy.sh                     # other port
docker compose -p flood-duel -f docker/docker-compose.yml down
```

The web image builds in two stages (Node runs the tests and `vite build`, nginx serves `dist/`). `PORT` (default 9000) and `BIND` (default 127.0.0.1) can also go in a `.env` file in the repo root, see `.env.example` (variables set in the environment win over `.env`). The containers restart unless stopped, and the web container has a health check.

## Homepage and downloads

`/` is a short homepage with a **Play online** button; the game itself is at `/play/`. The homepage offers the desktop apps found in `dist-native/`, which the web container mounts read-only as `/downloads/` and lists as JSON. Run `scripts/build-native.sh` and the new files appear on the page without a redeploy. With no builds the download section is hidden. Old versions stay listed in `/downloads/` but the page links only the newest file of each kind, so delete outdated files by hand.

## Second copy for testing

`PROJECT` names the compose project (default `flood-duel`), so a second copy can run next to the first:

```sh
PROXY=0 PROJECT=flood-duel-test PORT=9001 scripts/deploy.sh
```

Set `PROXY=0` when `.env` has `PROXY=1`. Otherwise the test copy joins the proxy network under the same name as the real one, and the proxy sends some visitors to it. A test copy has its own telemetry volume.

## Behind a reverse proxy

Nginx Proxy Manager, or another proxy on the external Docker network `proxy`: set `PROXY=1` in `.env`, run `scripts/deploy.sh`, then forward the proxy host to `http://flood-duel:8080` (scheme http, no websockets needed) and request a Let's Encrypt certificate there.

## Security

The game is static files (settings stay in the browser's `localStorage`), plus the telemetry collector. The web container runs nginx as a non-root user with a read-only filesystem, no Linux capabilities and `no-new-privileges`, and sends CSP, `nosniff` and `no-referrer` headers. It serves plain HTTP with no authentication; put a TLS reverse proxy in front before exposing it beyond a trusted network. Docker-published ports bypass host firewalls such as ufw, so `BIND` is the real access control.
