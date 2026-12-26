// Desktop (Tauri) builds only; main.js loads this when it runs inside Tauri. There is no browser chrome, so add
// a quit button + Esc (with a confirmation) and make the fullscreen buttons switch the window (it starts fullscreen).
const call = (cmd, args) => window.__TAURI_INTERNALS__.invoke(cmd, args);
const $ = id => document.getElementById(id);

const quit = Object.assign(document.createElement('dialog'), {
  id: 'quit',
  innerHTML: '<h2 style="margin-bottom:18px">Quit Flood Duel?</h2><div class="actions"><button class="btn" id="quitYes" type="button">Quit</button><button class="btn ghost" id="quitNo" type="button">Cancel</button></div>',
});
document.body.append(quit);
quit.oncancel = e => e.preventDefault(); // Esc is handled below so it toggles the dialog
$('quitYes').onclick = () => call('exit_app');
$('quitNo').onclick = () => quit.close();
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (quit.open) quit.close();
  else if (!document.querySelector('dialog[open]')) quit.showModal(); // the winner dialog closes itself on Esc
});

document.querySelectorAll('.fs').forEach(fs => {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'icon', textContent: '✕', title: 'Quit (Esc)', onclick: () => quit.showModal() });
  b.ariaLabel = 'Quit'; b.style.marginLeft = '8px';
  fs.after(b);
});

const showFs = on => document.querySelectorAll('.fs').forEach(b => { b.hidden = false; b.textContent = on ? '⤡' : '⤢'; });
document.addEventListener('click', e => { // capture: runs before main.js's browser-fullscreen handler, which it replaces
  if (!e.target.closest('.fs')) return;
  e.stopImmediatePropagation();
  call('fullscreen', { toggle: true }).then(showFs);
}, true);
call('fullscreen', { toggle: false }).then(showFs);

document.querySelectorAll('.home').forEach(a => (a.hidden = true)); // the app opens the game directly, there is no homepage
