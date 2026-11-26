import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameFolder = fileURLToPath(new URL('./game', import.meta.url));
const portFlag = process.argv.indexOf('--port');
const port = portFlag === -1 ? 8080 : Number(process.argv[portFlag + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use --port with a number from 1 to 65535.');

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  let local: string;
  try {
    const pathname = decodeURIComponent((req.url ?? '/').split('?')[0]);
    local = resolve(gameFolder, '.' + (pathname === '/' ? '/index.html' : pathname));
  } catch {
    res.writeHead(400).end('Invalid path'); return;
  }
  if (!local.startsWith(gameFolder + sep)) { res.writeHead(403).end('Outside the game folder'); return; }
  const file = await stat(local).catch(() => null);
  if (!file?.isFile()) { res.writeHead(404).end('File not found'); return; }
  res.writeHead(200, {
    'Content-Type': types[extname(local)] ?? 'application/octet-stream',
    'Content-Length': file.size,
    'Cache-Control': 'no-store',
    'Connection': 'close',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(local).on('error', () => res.destroy()).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Skyward Canyon ready at http://localhost:${port}`));
