#!/bin/sh
# Build the web image and (re)start the stack. Settings: PORT, BIND (published port / address) and PROXY=1
# (also join the reverse-proxy network), from the environment or from .env in the repo root.
# PROJECT overrides the compose project name, e.g. a second copy: PROJECT=flood-duel-test PORT=9001 scripts/deploy.sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist-native # mounted into the container as the homepage downloads; Docker would create it as root
env=""; [ -f .env ] && env="--env-file .env" # variables already in the environment win over .env
proxy=${PROXY:-$(sed -n 's/^PROXY=//p' .env 2>/dev/null || true)}
files="-f docker/docker-compose.yml"
[ "$proxy" = 1 ] && files="$files -f docker/docker-compose.proxy.yml"
# shellcheck disable=SC2086
exec docker compose -p "${PROJECT:-flood-duel}" $env $files up -d --build "$@"
