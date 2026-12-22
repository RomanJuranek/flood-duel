#!/bin/sh
# Build the desktop apps (Tauri) in Docker; nothing is installed on the host. Output goes to dist-native/.
# usage: scripts/build-native.sh [linux|windows|appimage|all]   (default: all)
set -eu
cd "$(dirname "$0")/.."
out=dist-native
version=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' package.json | head -1)

# copy files out of an image: copyout <image> <dest dir> <path in image>...
copyout() {
  image=$1 dest=$2; shift 2
  mkdir -p "$dest"; c=$(docker create "$image")
  for f in "$@"; do docker cp "$c:$f" "$dest/"; done
  docker rm "$c" >/dev/null
}

build() {
  [ -f "docker/tauri/Dockerfile.$1" ] || { echo "unknown target: $1 (linux, windows, appimage, all)" >&2; exit 2; }
  docker build -f "docker/tauri/Dockerfile.$1" -t "flood-duel-tauri-$1" .
  case $1 in
    linux) copyout flood-duel-tauri-linux "$out" /usr/local/bin/flood-duel ;;
    windows) copyout flood-duel-tauri-windows "$out/windows" /usr/local/bin/flood-duel.exe /usr/local/bin/WebView2Loader.dll ;; # keep both files together
    appimage) copyout flood-duel-tauri-appimage "$out" /usr/local/bin/flood-duel.AppImage
      mv "$out/flood-duel.AppImage" "$out/Flood-Duel-$version-x86_64.AppImage" ;;
  esac
}

if [ "${1:-all}" = all ]; then for t in linux windows appimage; do build "$t"; done; else build "$1"; fi
ls -lhR "$out"
