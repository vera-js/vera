/**
 * **Every example server, started and asked.** It must listen on this computer only, send nothing but the built packages
 * and the examples, and stay up after a path it cannot read. Each is booted as a subprocess with a preload that swaps its
 * port for a free one and reports the address it bound, so the row reads the server a reader runs, not its source.
 *
 * Paths are sent with `http.request`, never `fetch`: `fetch` resolves `..` before the request leaves, so a server that
 * does not check would look as if it did.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { request } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fsPath } from '../scripts/fs-path.mjs';
import { servedFile } from '../examples/served-file.mjs';

const ROOT = fsPath(new URL('..', import.meta.url));
/** Every example file that starts a listener: a new one is found here, not remembered. */
const SERVERS = execFileSync('git', ['grep', '-lE', '\\.listen\\(', '--', 'examples'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => /\.m?js$/.test(f));

const PRELOAD = `data:text/javascript,${encodeURIComponent(`
import { Server } from 'node:net';
const listen = Server.prototype.listen;
Server.prototype.listen = function (port, ...rest) {
  const server = this;
  server.once('listening', () => console.log('BOUND ' + JSON.stringify(server.address())));
  return listen.call(this, 0, ...rest);
};`)}`;

const boot = async (file) => {
  const child = spawn(process.execPath, ['--import', PRELOAD, join(ROOT, file)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  const address = new Promise((resolve, reject) => {
    const read = (chunk) => {
      output += chunk;
      const bound = /BOUND (\{.*\})/.exec(output)?.[1];
      if (bound) resolve(JSON.parse(bound));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('exit', (code) => reject(new Error(`${file} exited ${code} before it listened:\n${output}`)));
    setTimeout(() => reject(new Error(`${file} never listened:\n${output}`)), 20000).unref();
  });
  try {
    return { child, address: await address };
  } catch (error) {
    child.kill();
    throw error;
  }
};

const ask = (port, path) =>
  new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, timeout: 10000 }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('timeout', () => req.destroy(new Error(`no answer to ${path}`)));
    req.on('error', reject);
    req.end();
  });

/** What a checkout holds that is not for a browser, read by a string only that file contains. */
const PRIVATE = [
  ['/package.json', '"workspaces"'],
  ['/examples/../package.json', '"workspaces"'],
  ['/packages/../package.json', '"workspaces"'],
  ['/packages/%2e%2e/package.json', '"workspaces"'],
  ['/packages/..%2fpackage.json', '"workspaces"'],
  ['/.gitignore', 'node_modules'],
  ['/packages/../.gitignore', 'node_modules'],
];

test('CONTROL: each file asked for holds the mark it is known by', () => {
  for (const [path, mark] of PRIVATE) {
    const file = path.endsWith('.gitignore') ? '.gitignore' : 'package.json';
    assert.ok(readFileSync(join(ROOT, file), 'utf8').includes(mark), `${file} no longer holds ${mark}`);
  }
});

test('CONTROL: the example servers were found', () => {
  assert.ok(SERVERS.length >= 9, `${SERVERS.length}: ${SERVERS.join(', ')}`);
});

for (const file of SERVERS)
  test(`${file}: this computer only, the served folders only, and up after a path it cannot read`, async () => {
    const { child, address } = await boot(file);
    try {
      assert.equal(address.address, '127.0.0.1', 'the address it listens on');
      const { port } = address;
      /** A .js file, because the SSR example serves only those off disk. */
      const own = await ask(port, '/examples/ssr-node/components/hello-ssr.js');
      assert.equal(own.status, 200, 'CONTROL: it serves a file of the examples');
      assert.match(own.body, /hello-ssr/, 'CONTROL: and it is that file');
      for (const [path, mark] of PRIVATE) {
        const answer = await ask(port, path);
        assert.ok(!answer.body.includes(mark), `${path} was sent`);
      }
      await ask(port, '/%ff').catch(() => {});
      await ask(port, '/examples/%ff').catch(() => {});
      assert.equal((await ask(port, '/examples/ssr-node/components/hello-ssr.js')).status, 200, 'it still answers');
    } finally {
      child.kill();
    }
  });

test('servedFile: a link leading out of the served folders is not followed, and nothing throws', async () => {
  const root = mkdtempSync(join(tmpdir(), 'vera-served-'));
  try {
    mkdirSync(join(root, 'packages'));
    mkdirSync(join(root, 'examples'));
    mkdirSync(join(root, 'private'));
    writeFileSync(join(root, 'private', 'note.md'), 'x');
    writeFileSync(join(root, 'packages', 'a.js'), 'x');
    writeFileSync(join(root, 'packages', '.hidden'), 'x');
    /** A folder link, as `junction`: Windows makes one without the privilege a file link needs. */
    symlinkSync(join(root, 'private'), join(root, 'packages', 'out'), 'junction');
    symlinkSync(join(root, 'packages'), join(root, 'examples', 'in'), 'junction');
    const named = async (url) => (await servedFile(url, root)) !== null;
    assert.equal(await named('/packages/a.js?x=1'), true, 'CONTROL: a served file');
    assert.equal(await named('/examples/in/a.js'), true, 'CONTROL: a link inside the served folders');
    for (const url of ['/packages/out/note.md', '/private/note.md', '/packages/.hidden', '/packages/../private/note.md', '/packages\\..\\private\\note.md', '/packages/a.js%00', '/%ff', '/', '', undefined])
      assert.equal(await named(url), false, `${url}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
