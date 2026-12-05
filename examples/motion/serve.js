/**
 * Plain static file server for the buildless motion showcase: no transform, no resolution, no bundler. Bytes off disk,
 * exactly what a browser gets from a CDN, so the page runs the built bundles its import map names.
 *
 * It sends what every example server sends (`/packages/` and `/examples/`, see ../served-file.mjs), plus ONE more file,
 * named here: `bench/size-snapshot.json`, the repo's measured sizes, which the page's size panel reads. One named
 * file, not the folder: the rest of `bench/` is not for a browser.
 *
 *   node examples/motion/serve.js  ->  http://localhost:5180/examples/motion/
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { HOST, servedFile } from '../served-file.mjs';

const PORT = Number(process.env.PORT) || 5180;
const SNAPSHOT = fileURLToPath(new URL('../../bench/size-snapshot.json', import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

createServer(async (req, res) => {
  const url = (req.url ?? '/').split(/[?#]/)[0];
  const target = url === '/bench/size-snapshot.json' ? SNAPSHOT : await servedFile(req.url);
  try {
    if (!target) throw new Error('not served');
    const body = await readFile(target);
    res.writeHead(200, { 'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not found: ${url}\n\nIf this is a bundle, run \`npm run build\` first.`);
  }
}).listen(PORT, HOST, () => {
  console.log(`motion showcase: http://localhost:${PORT}/examples/motion/`);
});
