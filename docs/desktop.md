# Desktop apps

The same game as a small native app ([Tauri](https://tauri.app), system WebView). It starts fullscreen and has a quit button (Esc asks first). Everything is built in Docker, so nothing is installed on the host:

```sh
scripts/build-native.sh [linux|windows|appimage|all]    # results in dist-native/
```

The files are named `Flood-Duel-<version>-…` and the web deployment offers them on its homepage, see [deployment](deployment.md).

- `linux`: `-linux-x86_64`, a 3 MB binary that needs the system WebKitGTK (`libwebkit2gtk-4.1`).
- `windows`: `-windows-x64.zip` with `flood-duel.exe` and `WebView2Loader.dll`, which must stay next to it. It needs the WebView2 runtime (preinstalled on current Windows 10/11).
- `appimage`: `-x86_64.AppImage`, about 93 MB with WebKitGTK and GTK bundled. It still expects `libfribidi` and `libasound` from the system, which any desktop has.

The desktop apps have no telemetry and need no internet.
