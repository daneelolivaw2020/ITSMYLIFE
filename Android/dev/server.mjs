import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Local-only design server: source files win over generated Android assets.
const here = path.dirname(fileURLToPath(import.meta.url));
const android = path.dirname(here);
const source = path.join(android, 'web');
const assets = path.join(android, 'build', 'cut03-assets');
const host = '127.0.0.1';
const port = 5577;
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ttf': 'font/ttf',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};
if (!fs.existsSync(path.join(source, 'index.html')) || !fs.existsSync(path.join(assets, 'catalog.json'))) {
  console.error('Falta la fuente web o el catalogo de recursos. Ejecuta node Android/prepare.mjs desde la raiz.');
  process.exit(1);
}
const client = fs.readFileSync(path.join(here, 'live-css.js'));
const sourceRoot = fs.realpathSync(source);
const assetsRoot = fs.realpathSync(assets);
function inside(root, file) {
  const relative = path.relative(root, file);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}
function pick(root, name) {
  const candidate = path.resolve(root, name);
  if (!inside(root, candidate)) return;
  try {
    const real = fs.realpathSync(candidate);
    return inside(root, real) && fs.statSync(real).isFile() ? real : undefined;
  } catch { return; }
}
function snapshot() {
  const result = {};
  function walk(folder) {
    for (const file of fs.readdirSync(folder, { withFileTypes: true })) {
      if (file.name.startsWith('.') || file.isSymbolicLink()) continue;
      const target=path.join(folder,file.name);
      if (file.isDirectory()) {walk(target);continue;}
      if (!file.isFile() || !/\.(css|js|html)$/i.test(file.name)) continue;
      try {
        const stat = fs.statSync(target);
        result[path.relative(sourceRoot,target).split(path.sep).join('/')] = stat.mtimeMs + ':' + stat.size;
      } catch { /* a file can be briefly absent during an atomic save */ }
    }
  }
  walk(sourceRoot);
  return result;
}
function send(res, status, type, data, method) {
  res.writeHead(status, {
    'Content-Type': type, 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin'
  });
  res.end(method === 'HEAD' ? undefined : data);
}
const server = http.createServer((req, res) => {
  //console.log('HOST:', req.headers.host);
  const reply = (status, type, data) => send(res, status, type, data, req.method);
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'text/plain', 'Solo lectura');
    if (req.headers.host !== host + ':' + port && req.headers.host !== 'localhost:' + port) {
      return reply(403, 'text/plain', 'Solo acceso local');
    }
    const url = new URL(req.url, 'http://' + host + ':' + port);
    if (url.pathname === '/__design/status') return reply(200, mime['.json'], JSON.stringify({ files: snapshot() }));
    if (url.pathname === '/__design/live-css.js') return reply(200, mime['.js'], client);
    const name = decodeURIComponent(url.pathname).slice(1) || 'index.html';
    if (name.includes('\\') || name.includes(':') || name.split('/').some(part => !part || part.startsWith('.'))) {
      return reply(404, 'text/plain', 'No encontrado');
    }
    const type = mime[path.extname(name).toLowerCase()];
    if (!type) return reply(404, 'text/plain', 'No encontrado');
    const file = pick(sourceRoot, name) || pick(assetsRoot, name);
    if (!file) return reply(404, 'text/plain', 'No encontrado');
    if (name === 'index.html') {
      const html = fs.readFileSync(file, 'utf8').replace(/<\/head>/i,
        '<script src="/__design/live-css.js" defer></script>\n</head>');
      return reply(200, type, html);
    }
    return reply(200, type, fs.readFileSync(file));
  } catch { return reply(500, 'text/plain', 'Error en servidor local'); }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'El puerto 5577 ya esta ocupado. Si el estudio ya esta abierto, usa esa ventana.' : error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log('ITSMYLIFE - Estudio de diseno local');
  console.log('http://' + host + ':' + port + '/');
  console.log('Edita Android/web. CSS en vivo; HTML/JS recargan la pagina.');
  console.log('Solo esta computadora. Ctrl+C para detener.');
});
