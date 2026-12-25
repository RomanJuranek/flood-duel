// Anonymous game counters for the online deployment only. VITE_TELEMETRY=1 is set when building the web image
// (docker/Dockerfile); desktop and other builds leave it unset, so they contain no telemetry and work offline.
// shortcut: fire and forget, a failed request is not retried; upgrade if lost events ever matter.
export const ping = import.meta.env.VITE_TELEMETRY
  ? (event, id, extra) => fetch('t', {
      method: 'POST', keepalive: true, // same-origin; nginx appends the body to a log file
      body: JSON.stringify({ id, event, time: new Date().toISOString(), version: __APP_VERSION__, ...extra }),
    }).catch(() => {})
  : () => {};
