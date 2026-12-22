// Commands for the desktop build (called from src/native.js): quit, and window fullscreen (query or toggle).
#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
  app.exit(0);
}

#[tauri::command]
fn fullscreen(window: tauri::WebviewWindow, toggle: bool) -> bool {
  let on = window.is_fullscreen().unwrap_or(false);
  if toggle {
    let _ = window.set_fullscreen(!on);
    return !on;
  }
  on
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![exit_app, fullscreen])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
