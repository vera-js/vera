/** **`serveFound()`**: the parts that come late, one that is swapped, and nothing after the release. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.__DEV__ = true;
const { serveFound } = await import('../packages/components-utils/src/serve-found.ts');

const place = () => {
  const { window } = new JSDOM('<x-host></x-host>');
  const host = window.document.querySelector('x-host');
  const said = [];
  const release = serveFound(
    host,
    () => ({ field: host.querySelector('input'), button: host.querySelector('button') }),
    ({ field, button }) => {
      if (field === null) return null;
      const what = `${field.name}${button === null ? '' : ' and its button'}`;
      said.push(what);
      return () => said.push(`not ${what}`);
    },
    ({ field }) => said.push(field === null ? 'missing' : 'there'),
  );
  return { host, said, release, task: () => new Promise((resolve) => window.setTimeout(resolve, 0)) };
};

test('parts that come late are served, at any depth, and again when one is swapped or added, the release first', async () => {
  const { host, said, task } = place();
  assert.deepEqual(said, []);
  host.innerHTML = '<p><input name="a"></p>';
  await task();
  assert.deepEqual(said, ['a', 'there'], 'and the check finds it there');
  host.firstChild.append('text');
  await task();
  assert.equal(said.length, 2, 'a change that is no part of it');
  host.append(host.ownerDocument.createElement('button'));
  await task();
  host.querySelector('input').replaceWith(Object.assign(host.ownerDocument.createElement('input'), { name: 'b' }));
  await task();
  assert.deepEqual(said.slice(2), ['not a', 'a and its button', 'not a and its button', 'b and its button']);
  host.replaceChildren();
  await task();
  assert.deepEqual(said.slice(6), ['not b and its button']);
});

test('missing is said once, a task later, and not after the release; nothing is served after it', async () => {
  const one = place();
  await one.task();
  await one.task();
  assert.deepEqual(one.said, ['missing']);
  const two = place();
  two.release();
  two.host.innerHTML = '<input name="a">';
  await two.task();
  assert.deepEqual(two.said, []);
  one.host.innerHTML = '<input name="a">';
  await one.task();
  one.release();
  one.host.replaceChildren();
  await one.task();
  assert.deepEqual(one.said, ['missing', 'a', 'not a'], 'CONTROL: released once');
});
