(() => {
  'use strict';
  let previous = null;
  let busy = false;
  let stamp = 0;
  async function update() {
    if (busy) return;
    busy = true;
    try {
      const response = await fetch('/__design/status', { cache: 'no-store' });
      if (!response.ok) return;
      const { files } = await response.json();
      if (!previous) { previous = files; return; }
      const changed = [...new Set([...Object.keys(previous), ...Object.keys(files)])]
        .filter(file => previous[file] !== files[file]);
      if (!changed.length) return;
      previous = files;
      if (changed.some(file => /\.(html|js)$/i.test(file))) {
        location.reload();
        return;
      }
      for (const link of [...document.querySelectorAll('link[rel="stylesheet"][href]')]) {
        const url = new URL(link.href);
        if (url.origin !== location.origin || !changed.includes(decodeURIComponent(url.pathname.slice(1)))) continue;
        const next = link.cloneNode();
        url.searchParams.set('__live', Date.now() + '-' + (++stamp));
        next.href = url.href;
        next.addEventListener('load', () => link.remove(), { once: true });
        next.addEventListener('error', () => next.remove(), { once: true });
        link.after(next);
      }
    } catch { /* keep the app open while the server is temporarily offline */ }
    finally { busy = false; }
  }
  update();
  setInterval(update, 650);
})();
