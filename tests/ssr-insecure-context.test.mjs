/**
 * **The package loads and renders outside a secure context**, where `crypto.randomUUID` does not exist (a worker of a
 * sandboxed frame), and its two private names stay random: markup a request brings in must not be able to spell them.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const condition = process.execArgv.some((arg) => arg.includes('development')) ? ['--conditions=development'] : [];
/** A process of its own: the names are made once, at import. */
const run = (before) => JSON.parse(execFileSync(process.execPath, [...condition, '--input-type=module', '-e', `
  ${before}
  const { renderToString } = await import('@verajs/ssr');
  const { INSTANCE_ATTRIBUTE } = await import('./packages/ssr/dist/vera/nodes.js');
  const { html } = await renderToString(new URL('./tests/fixtures/ssr/hello-ssr.js', 'file:///' + process.cwd().replaceAll('\\\\', '/') + '/'));
  console.log(JSON.stringify({ html, name: INSTANCE_ATTRIBUTE, uuid: typeof crypto.randomUUID }));
`], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

test('without crypto.randomUUID a page renders as it does with it, and each process has names of its own', () => {
  const here = run(''), insecure = run('delete Crypto.prototype.randomUUID;');
  assert.deepEqual([here.uuid, insecure.uuid], ['function', 'undefined'], 'CONTROL: the second process had none');
  assert.ok(here.html.length > 50, 'CONTROL: something was rendered');
  assert.equal(insecure.html, here.html);
  for (const { name } of [here, insecure]) assert.match(name, /^vera-ssr-[0-9a-f]{32}$/);
  assert.notEqual(here.name, insecure.name);
});
