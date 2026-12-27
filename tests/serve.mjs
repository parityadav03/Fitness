// Serves dist/ the way a published artifact does: from a nested address, with
// only the page's own files allowed to load.
//   node tests/serve.mjs        opens http://localhost:4180/artifact/dayform/
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const BASE = '/artifact/dayform/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
export const CSP = [
  "default-src 'none'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "img-src 'self' data: blob:", "connect-src 'self'", "media-src 'self' data: blob:", "form-action 'none'", "base-uri 'self'",
].join('; ');

export function serve(port = 0) {
  if (!existsSync(join(root, 'index.html'))) throw new Error('Run "npm run build" first');
  // Read everything once. Just after a build, the first read of a file can take seconds on Windows.
  const files = new Map(readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => {
    const path = join(f.parentPath, f.name);
    return [path.slice(root.length + 1).split(sep).join('/'), readFileSync(path)];
  }));
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/favicon.ico') return res.writeHead(204).end();
    if (!path.startsWith(BASE)) return res.writeHead(path === '/' ? 302 : 404, path === '/' ? { location: BASE } : {}).end();
    const name = path.slice(BASE.length) || 'index.html';
    const body = files.get(name);
    if (!body) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': 'no-store' }).end(body);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}${BASE}`, close: () => server.close() })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(`Open ${(await serve(4180)).url}`);