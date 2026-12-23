/**
 * **`scripts/check-published-bytes.mjs` is red for a package whose built bytes are not npm's and that no changeset
 * names.** The rules are held here on made-up packages; the last rows run the script itself against a registry of this
 * process's own, over the packages this tree has built, so nothing here needs the network.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { packageDirs } from '../scripts/packages.mjs';
import { builtFiles, bytesVerdict, differences, fetchTarball, filesOf, namedByChangesets, productionFiles, shippedBy } from '../scripts/published-bytes.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** One ustar entry: a header block, then the body padded to whole blocks. */
const tarEntry = (path, body, { type = '0', prefix = '' } = {}) => {
  const header = Buffer.alloc(512);
  header.write(path, 0, 100);
  header.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124);
  header.write(type, 156);
  header.write('ustar\0' + '00', 257);
  header.write(prefix, 345, 155);
  return Buffer.concat([header, body, Buffer.alloc((512 - (body.length % 512)) % 512)]);
};
const tgz = (...entries) => gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
const packed = (files) => tgz(...[...files].map(([path, body]) => tarEntry(`package/${path}`, Buffer.from(body))));
const integrityOf = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`;

test('a tarball is read by its paths: a body of any length, a split path and a pax path', () => {
  const exact = Buffer.alloc(512, 'x');
  const long = `dist/${'a'.repeat(120)}.min.js`;
  const pax = `path=package/${long}\n`;
  const files = filesOf(tgz(
    tarEntry('package/dist/a.min.js', Buffer.from('one')),
    tarEntry('package/dist/empty.js', Buffer.alloc(0)),
    tarEntry('package/dist/exact.js', exact),
    tarEntry('dist/b.min.js', Buffer.from('two'), { prefix: 'package' }),
    tarEntry('PaxHeader', Buffer.from(`${pax.length + 4} ${pax}`), { type: 'x' }),
    tarEntry('package/short', Buffer.from('three')),
    tarEntry('package/last.js', Buffer.from('four')),
  ));
  assert.deepEqual([...files.keys()], ['dist/a.min.js', 'dist/empty.js', 'dist/exact.js', 'dist/b.min.js', long, 'last.js']);
  assert.equal(String(files.get('dist/b.min.js')), 'two');
  assert.ok(files.get('dist/exact.js').equals(exact));
  assert.equal(String(files.get(long)), 'three', 'the pax path names the entry after it, and only that one');
  assert.throws(() => filesOf(tgz(tarEntry('package/link', Buffer.alloc(0), { type: '2' }))), /type "2", which this does not read/);
});

test('what is compared: the min files, or every script outside development for a package with none', () => {
  assert.deepEqual(productionFiles(['dist/b.min.js', 'dist/a.min.js', 'dist/a.min.js.map', 'dist/a.d.ts', 'dist/development/a.js', 'src/a.min.js']), ['dist/a.min.js', 'dist/b.min.js']);
  assert.deepEqual(productionFiles(['dist/vera/render.js', 'dist/vera/render.d.ts', 'dist/development/x.js', 'README.md']), ['dist/vera/render.js']);
});

test('a byte, a file more and a file less are each a difference; equal files are none (CONTROL)', () => {
  const npm = new Map([['dist/a.min.js', Buffer.from('a')], ['dist/b.min.js', Buffer.from('b')]]);
  assert.deepEqual(differences(npm, new Map(npm)), [], 'CONTROL');
  assert.deepEqual(differences(npm, new Map([['dist/a.min.js', Buffer.from('A')], ['dist/c.min.js', Buffer.from('c')]])), [
    'dist/b.min.js is on npm and not built here',
    'dist/c.min.js is built here and not on npm',
    'dist/a.min.js differs',
  ]);
  const server = new Map([['dist/vera/render.js', Buffer.from('r')]]);
  const withTypes = new Map([...server, ['dist/vera/types.js', Buffer.from('')]]);
  assert.deepEqual(differences(server, withTypes, shippedBy(['dist', '!dist/vera/types.js'])), [], 'a file the manifest keeps out is not missing on npm');
  assert.equal(differences(server, withTypes).length, 1, 'CONTROL: without the manifest it is');
});

test('a changeset names its packages in its front matter alone, quoted either way, for any bump', () => {
  const named = namedByChangesets([
    '---\n"@verajs/core": patch\n\'@vera-components/tag-input\': minor\n---\n\n"@verajs/ssr": patch is only said here.\n',
    '---\r\n"@verajs/lite": major\r\n---\r\ntext',
    '# Changesets\n\n"@verajs/jsx": patch\n',
  ]);
  assert.deepEqual([...named], ['@verajs/core', '@vera-components/tag-input', '@verajs/lite']);
});

test('PLANT: changed bytes are red with no changeset, and wait for the release with one', () => {
  const red = bytesVerdict('@vera-components/tabs', '0.1.0', ['dist/vera-tabs.min.js differs'], new Set(['@vera-components/table']));
  assert.equal(red.verdict, 'red');
  assert.match(red.why, /tabs: this tree does not build what 0\.1\.0 is on npm, and no changeset names it[\s\S]*vera-tabs\.min\.js differs/);
  assert.equal(bytesVerdict('@vera-components/tabs', '0.1.0', ['dist/vera-tabs.min.js differs'], new Set(['@vera-components/tabs'])).verdict, 'waiting');
  assert.equal(bytesVerdict('@vera-components/tabs', '0.1.0', [], new Set()).verdict, 'same');
});

test('a tarball that is not the bytes its integrity names is refused after three tries, and a dropped request is not', async () => {
  const bytes = packed([['dist/a.min.js', 'a']]);
  let calls = 0;
  const answering = (each) => async () => (calls++, each());
  const seams = (each) => ({ fetch: answering(each), wait: async () => {} });
  await assert.rejects(fetchTarball({ tarball: 'https://r/a.tgz', integrity: 'sha512-other' }, seams(() => new Response(bytes))), /not the bytes its integrity names \(3 tries\)/);
  assert.equal(calls, 3);
  calls = 0;
  const got = await fetchTarball({ tarball: 'https://r/a.tgz', integrity: integrityOf(bytes) }, seams(() => {
    if (calls === 1) throw new Error('fetch failed');
    return new Response(bytes);
  }));
  assert.ok(got.equals(bytes) && calls === 2);
});

/** The script run against `answer(name)`: a record, `null` (404) or `undefined` (500). */
const run = async (answer, tarballs = new Map()) => {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url.slice(1));
    if (tarballs.has(path)) return response.end(tarballs.get(path));
    const record = answer(path, `http://127.0.0.1:${server.address().port}`);
    response.statusCode = record === undefined ? 500 : record === null ? 404 : 200;
    response.end(JSON.stringify(record ?? {}));
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  try {
    return await new Promise((ended) => {
      const child = spawn(process.execPath, ['scripts/check-published-bytes.mjs'], { cwd: root, env: { ...process.env, VERA_NPM_REGISTRY: `http://127.0.0.1:${server.address().port}` } });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('close', (code) => ended({ code, output }));
    });
  } finally {
    server.close();
  }
};

/** A built public package no waiting changeset names: the one the rows below publish to their own registry. */
const waiting = namedByChangesets(globSync('.changeset/*.md', { cwd: root }).map((file) => readFileSync(root + file, 'utf8')));
const subject = packageDirs()
  .map((dir) => ({ dir: root + dir, manifest: JSON.parse(readFileSync(`${root}${dir}/package.json`, 'utf8')) }))
  .find(({ dir, manifest }) => !manifest.private && !waiting.has(manifest.name) && productionFiles(builtFiles(dir).keys()).some((path) => path.endsWith('.min.js')));

const publishedAs = (files) => {
  const { name, version } = subject.manifest;
  const bytes = packed(files);
  return run((asked, at) => (asked === name ? { versions: { [version]: { dist: { tarball: `${at}/it.tgz`, integrity: integrityOf(bytes) } } } } : null), new Map([['it.tgz', bytes]]));
};

test('the script passes a tree that builds what npm has, and is red by name for one changed byte', async () => {
  assert.ok(subject, 'CONTROL: a built public package that no changeset names');
  const files = builtFiles(subject.dir);
  const same = await publishedAs(files);
  assert.equal(same.code, 0, same.output);
  assert.match(same.output, /: 1 compared with npm, \d+ with a version npm does not have yet, 0 changed/, 'CONTROL: one was compared');

  const [min] = productionFiles(files.keys());
  const changed = await publishedAs(new Map([...files, [min, Buffer.concat([files.get(min), Buffer.from(' ')])]]));
  assert.equal(changed.code, 1, changed.output);
  assert.ok(changed.output.includes(`✗ ${subject.manifest.name}: this tree does not build`) && changed.output.includes(`${min} differs`), changed.output);
});

test('a registry that answers with an error is red, never a pass', async () => {
  const { code, output } = await run(() => undefined);
  assert.equal(code, 1);
  assert.match(output, /could not compare with npm: .*answered 500/);
});
