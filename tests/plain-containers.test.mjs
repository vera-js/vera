/**
 * **What holds for every container a plain form serves** (`plain-containers.mjs`): one the page moves, with what is around it, still works and has one set of our nodes; and what we put beside a
 * list goes with it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from '../scripts/fs-path.mjs';
import { load } from './dist.mjs';
import { CONTAINERS, containersPage, task } from './plain-containers.mjs';

console.warn = () => {};
const ROOT = new URL('..', import.meta.url);

test('the list of containers is every component that serves one by its mark', () => {
  const found = readdirSync(new URL('packages/components/', ROOT)).filter((name) => {
    try {
      return readdirSync(new URL(`packages/components/${name}/src/`, ROOT), { recursive: true }).some((path) => String(path).endsWith('.ts') && /adoptMarked\(|'_\$veraMenuRoot\$'/.test(readFileSync(new URL(`packages/components/${name}/src/${posix(String(path))}`, ROOT), 'utf8')));
    } catch {
      return false;
    }
  });
  assert.deepEqual(found.sort(), CONTAINERS.map(({ entry }) => entry.split('/')[0]).sort());
  assert.equal(found.length, 19);
});

for (const container of CONTAINERS)
  test(`${container.entry}: moved into another section by what is around it, it still works, with one set of our nodes`, async () => {
    const { document, entries, serve } = await containersPage([container]);
    /** But for what is being said: it comes and goes by its own time. */
    const count = () => [...document.body.querySelectorAll('*')].filter((node) => node.parentElement.closest('[data-vera-announce]') === null).length;
    document.body.innerHTML = `<section><div>${container.markup}</div></section><section></section>`;
    const [from, to] = document.querySelectorAll('section');
    serve();
    await task(40);
    const list = document.querySelector(container.list);
    const use = () => container.use(list, entries.get(container.entry));
    const stood = count();
    assert.equal(await use(), true, 'CONTROL: it works where it was');
    await task(40);
    const used = count();
    to.append(from.firstChild);
    await task(40);
    assert.equal(count(), used, 'moved, nothing of ours is there twice or left behind');
    assert.equal(await use(), true, 'it works where it is');
    /** Out of the page for a while, as a framework keeps a view, and back. */
    const kept = to.firstChild;
    kept.remove();
    document.defaultView.dispatchEvent(new document.defaultView.Event('pageshow'));
    await task(40);
    to.append(kept);
    serve();
    await task(40);
    assert.equal(await use(), true, 'and as it is back');
    assert.ok(stood > 3);
  });

/** Those that are no container, and are served by the start of an animation too. A page whose rules turn animations off has no other word of them. */
const LEAVES = {
  alert: '<div data-vera-alert="error">Not sent</div>',
  avatar: '<span data-vera-avatar data-vera-name="Ada Lovelace"></span>',
  button: '<button data-vera-button data-vera-wait>Send</button>',
  checkbox: '<input type="checkbox" data-vera-checkbox data-vera-indeterminate>',
  'format-number': '<data data-vera-format-number value="1234.5">1234.5</data>',
  kbd: '<kbd data-vera-kbd data-vera-keys="Mod+K">Ctrl+K</kbd>',
  'local-time': '<time data-vera-local-time datetime="2026-01-02T03:04:05Z">then</time>',
  progress: '<progress data-vera-progress data-vera-shape="circle" value="40" max="100"></progress>',
  range: '<input type="range" data-vera-range value="40">',
  rating: '<span data-vera-rating data-vera-value="3">3 of 5</span>',
  'relative-time': '<time data-vera-relative-time datetime="2020-01-02T03:04:05Z">then</time>',
  spinner: '<span data-vera-spinner data-vera-wait></span>',
};
for (const [name, markup] of Object.entries(LEAVES))
  test(`${name}/plain: adopt(document) asked again serves what was added since (CONTROL: until then, not)`, async () => {
    const { document } = await containersPage([]);
    const { adopt } = await load(`vera-components/${name}/plain`);
    adopt(document);
    document.body.innerHTML = markup;
    const [element] = document.body.children;
    /** What is written on it, and what is kept on it: its names of ours. The development look's word on it is no serving. */
    const read = () => [element.outerHTML, element.indeterminate, ...Object.getOwnPropertyNames(element).filter((key) => key.startsWith('_$') && !/Said\$?$/.test(key))].join();
    const written = read();
    await task();
    assert.equal(read(), written, 'CONTROL');
    adopt(document);
    await task();
    assert.notEqual(read(), written);
    const served = read();
    adopt(document);
    await task();
    assert.equal(read(), served, 'and a third time changes nothing');
  });

test('a required tree taken out alone leaves nothing the form is refused for; one moved alone keeps its control beside it', async () => {
  const { document, serve } = await containersPage(CONTAINERS.filter(({ entry }) => entry === 'tree/plain-form'));
  document.body.innerHTML = '<form><div id="one"><ul data-vera-tree data-vera-name="t" data-vera-selection="single" data-vera-required aria-label="F"><li data-vera-value="a"><span>a</span></li></ul></div><div id="two"></div><button>Send</button></form>';
  serve();
  await task();
  const [form] = document.forms, tree = document.querySelector('ul'), at = (id) => document.getElementById(id);
  const ours = () => [...form.querySelectorAll('[data-vera-tree-required],[data-vera-tree-error]')].map((node) => node.localName);
  document.querySelector('button').click();
  assert.deepEqual([form.checkValidity(), ours()], [false, ['p', 'input']], 'CONTROL: refused, and said');
  at('two').append(tree);
  await task();
  assert.deepEqual([at('one').children.length, ours(), form.checkValidity()], [0, ['p', 'input'], false], 'moved: both are beside it');
  assert.ok(at('two').contains(form.querySelector('[data-vera-tree-error]')));
  tree.remove();
  await task();
  assert.deepEqual([ours(), form.checkValidity(), tree.hasAttribute('aria-describedby')], [[], true, false]);
  at('one').append(tree);
  serve();
  await task();
  assert.deepEqual([ours(), form.checkValidity()], [['input'], false], 'back, it is asked again');
});

test('a list box taken out alone takes the line that said what is missing with it, and moved, it keeps it', async () => {
  const { document, entries, serve } = await containersPage(CONTAINERS.filter(({ entry }) => entry === 'listbox/plain'));
  document.body.innerHTML = '<form><div id="one"><ul data-vera-listbox aria-label="L"><li><label><input type="radio" name="l" required> a</label></li></ul></div><div id="two"></div></form>';
  serve();
  await task();
  const list = document.querySelector('ul'), lines = () => document.querySelectorAll('[data-vera-listbox-error]').length;
  assert.equal(entries.get('listbox/plain').reportValidity(list), false);
  assert.equal(lines(), 1, 'CONTROL: said');
  document.getElementById('two').append(list);
  await task();
  assert.deepEqual([lines(), list.nextElementSibling?.localName], [1, 'p']);
  list.remove();
  await task();
  assert.equal(lines(), 0);
});

test('a context menu whose section is taken out while it is open leaves no node of ours in the page', async () => {
  const { document } = await containersPage(CONTAINERS.filter(({ entry }) => entry === 'menu/plain'));
  document.body.innerHTML = '<section><p data-vera-context-menu="m">Text</p><div id="m" popover data-vera-menu aria-label="M"><button type="button">One</button></div></section>';
  const spans = () => document.querySelectorAll('span[popover]').length;
  const { MouseEvent } = document.defaultView;
  document.querySelector('p').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, button: 2, clientX: 5, clientY: 5 }));
  await task();
  assert.equal(spans(), 1, 'CONTROL: it stands at the pointer');
  /** What a page does near an open menu is its own. */
  document.body.insertAdjacentHTML('beforeend', '<ul><li>new</li></ul>');
  document.querySelector('section').insertAdjacentHTML('beforeend', '<ul><li>new</li></ul>');
  document.querySelector('section ul').remove();
  await task();
  assert.deepEqual([spans(), document.getElementById('m').matches(':popover-open')], [1, true], 'lists come and go beside it');
  document.querySelector('section').remove();
  await task();
  assert.equal(spans(), 0);
});

test('one taken out in the task it was served in says nothing and throws nothing: it has no root to be read in', async () => {
  const { document, serve } = await containersPage();
  const thrown = [];
  document.defaultView.addEventListener('error', (event) => (event.preventDefault(), thrown.push(String(event.error))));
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    for (const { markup } of CONTAINERS) {
      document.body.innerHTML = `<p id="l">L</p>${markup.replace('>', ' aria-labelledby="l">')}`;
      serve();
      document.body.replaceChildren();
    }
    /** A list of rows is looked at a second after it is served. */
    await task(1200);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual([thrown, said], [[], []]);
});
