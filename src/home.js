// Homepage: decorative board and the download list (only what is actually in /downloads/).
const PALETTE = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
document.getElementById('ver').textContent = 'v' + __APP_VERSION__;

const art = document.getElementById('art');
for (let i = 0; i < 54; i++) {
  const c = document.createElement('i');
  c.style.background = PALETTE[(Math.random() * 6) | 0];
  if (i === 0) c.className = 's';
  if (i === 53) c.className = 's b';
  art.append(c);
}

const KINDS = [ // file name pattern, title, hint
  [/^Flood-Duel-([\d.]+)-windows-x64\.zip$/, 'Windows', 'zip: unpack it and run flood-duel.exe'],
  [/^Flood-Duel-([\d.]+)-x86_64\.AppImage$/, 'Linux: AppImage', 'bundles everything, make it executable'],
  [/^Flood-Duel-([\d.]+)-linux-x86_64$/, 'Linux: binary', 'small, needs WebKitGTK installed'],
];
const newer = (a, b) => b.version.localeCompare(a.version, undefined, { numeric: true });

fetch('downloads/').then(r => r.json()).then(files => {
  const found = KINDS.flatMap(([re, title, hint]) => {
    const best = files.filter(f => f.type === 'file' && re.test(f.name)).map(f => ({ ...f, version: f.name.match(re)[1] })).sort(newer)[0];
    return best ? [{ ...best, title, hint }] : [];
  });
  if (!found.length) return;
  document.querySelector('#dl .list').replaceChildren(...found.map(f => Object.assign(document.createElement('a'), {
    className: 'get', href: 'downloads/' + encodeURIComponent(f.name), download: '',
    innerHTML: `<b>${f.title}</b><small>v${f.version} · ${(f.size / 1e6).toFixed(f.size > 2e7 ? 0 : 1)} MB</small><small>${f.hint}</small>`,
  })));
  document.getElementById('dl').hidden = false;
}).catch(() => {}); // no listing (dev server, no builds): the section stays hidden
