/**
 * Plain static file server, same reasoning as `examples/cdn-js/serve.js`: no transform, no resolution, bytes off disk,
 * so the import map behaves exactly as it would on a CDN. Serves the repo root so `/packages/<pkg>/dist/*.min.js`
 * resolves as written. The page itself is generated and committed (`scripts/build-components-page.mjs`).
 *
 *   node examples/components/serve.js  ->  http://localhost:5178/examples/components/
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { HOST, servedFile } from '../served-file.mjs';

const PORT = Number(process.env.PORT) || 5178;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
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
}).listen(PORT, HOST, () => console.log(`vera components: http://localhost:${PORT}/examples/components/`));
