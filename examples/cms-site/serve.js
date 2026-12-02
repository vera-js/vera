/**
 * Plain static file server, same reasoning as `examples/cdn-js/serve.js`: no transform, no
 * resolution, bytes off disk — the importmap and the manifest fetches behave exactly as they
 * would on a CDN. Serves the repo root so `/packages/<pkg>/dist/*.min.js` resolves as written.
 *
 *   node examples/cms-site/serve.js  ->  http://localhost:5176/examples/cms-site/
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { HOST, servedFile } from '../served-file.mjs';

const PORT = Number(process.env.PORT) || 5176;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

createServer(async (request, response) => {
  const file = await servedFile(request.url);
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
}).listen(PORT, HOST, () => console.log(`cms site at http://localhost:${PORT}/examples/cms-site/`));
