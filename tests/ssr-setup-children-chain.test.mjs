/**
 * **The server's two `'init'` inserts are wired once, and give a host its children back where they stood.** With slots
 * wired the server takes a host's children out while the other `'init'` inserts run and puts them back for its setup
 * (so the client's slots module, which records a host that holds children, stays asleep under the server's DOM). They
 * are wired the first time a render finds slots wired, by asking core's registry whether it holds them: it holds the
 * functions themselves, so the answer is yes from then on. Here, in the server's own process: three renders leave
 * exactly one of each in the chain and nothing is said; and an `'init'` insert of the page's own that adds a node to
 * the host between the two finds the written children back BEFORE its node, as they stand in the browser, where it
 * would have added it after them.
 */
import { renderToString } from '@verajs/ssr';
import { wire, inserts } from '@verajs/core';
import assert from 'node:assert/strict';
import test from 'node:test';

const { slots } = await import('@verajs/renderer/slots');
const FIXTURE = new URL('./fixtures/ssr/setup-children-ssr.js', import.meta.url);
const KIDS = '<b>one</b>text<b>two</b>';
const named = (name) => (inserts.get('init') ?? []).filter((fn) => fn.name === name).length;

test('CONTROL: before slots are wired the server has no init insert of its own', async () => {
  await renderToString(FIXTURE, { tag: 'sc-light', children: KIDS });
  assert.equal(named('takenOut') + named('givenBack'), 0);
});

test('three renders with slots wired leave one of each in the chain, and nothing is said', async () => {
  wire([slots]);
  const said = [];
  const { warn, error } = console;
  console.warn = (...parts) => said.push(parts.join(' '));
  console.error = (...parts) => said.push(parts.join(' '));
  try {
    for (const tag of ['sc-light', 'sc-shadow', 'st-nothing']) await renderToString(FIXTURE, { tag, children: KIDS });
  } finally {
    Object.assign(console, { warn, error });
  }
  assert.equal(named('takenOut'), 1);
  assert.equal(named('givenBack'), 1);
  assert.deepEqual(said, []);
});

test('a node another init insert adds meanwhile stands after the written children, as in the browser', async () => {
  /** Between the server's two: the host is empty when this runs, and in a browser it would hold its children. */
  wire({ name: 'test/adds-a-node', on: 'init', priority: 50, fn: (element) => {
    if (element.localName === 'sc-light') element.appendChild(Object.assign(document.createElement('i'), { textContent: 'added' }));
  } });
  const { html } = await renderToString(FIXTURE, { tag: 'sc-light', children: KIDS });
  assert.ok(html.includes(`<!--[-->${KIDS}<i>added</i><!--]-->`), `the written children first, then the added node, all of them the host's light content: ${html}`);
  assert.ok(html.includes('<p>2</p>'), `and the setup counted the two it was written with: ${html}`);
});
