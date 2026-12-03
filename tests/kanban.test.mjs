/**
 * **<vera-kanban> over the author's columns**, through its built bundle in jsdom, both builds: the keys across columns, an
 * empty column and one that takes nothing, the limit, both events, Escape, focus, what is said, a framework that moves its
 * own data, and what is given back. Its drag and its layout are the browser's rows (`tests/browser/kanban.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
console.error = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/kanban');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  flush();
  await wait(5);
  flush();
};
const card = (name) => `<li><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`;
const column = (id, cards, more = '') => `<section aria-labelledby="h-${id}"><h3 id="h-${id}">${id}</h3><ul data-column="${id}" ${more}>${[...cards].map(card).join('')}</ul></section>`;
let host;
let log;
const mount = async (markup, own = '') => {
  document.body.innerHTML = '';
  await settle();
  /** What an earlier row had waiting to be said. */
  await wait(350);
  for (const region of document.querySelectorAll('[data-vera-announce]')) region.replaceChildren();
  warned.length = 0;
  log = [];
  document.body.innerHTML = `<vera-kanban ${own}>${markup}</vera-kanban><button id="out">Out</button>`;
  host = document.querySelector('vera-kanban');
  for (const type of ['beforekanbanchange', 'kanbanchange'])
    host.addEventListener(type, ({ detail: { item, from, to, reason } }) => log.push([type, item.textContent.trim(), from.list.dataset.column, from.index, to.list.dataset.column, to.index, reason].join(' ')));
  await settle();
};
const list = (id) => host.querySelector(`[data-column="${id}"]`);
/** Each column's cards, as "A B|C|". */
const board = () => [...host.querySelectorAll('[data-column]')].map((each) => [...each.children].filter((li) => li.dataset.veraPart !== 'empty').map((li) => li.textContent.trim()).join(' ')).join('|');
const handle = (name) => host.querySelector(`[aria-label="Move ${name}"]`);
const lift = (name) => {
  handle(name).focus();
  handle(name).click();
};
const key = (name) => document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));
const drop = () => document.activeElement.click();
const said = async () => {
  await wait(350);
  return [...document.querySelectorAll('[data-vera-announce] > div')].map((each) => each.textContent);
};

test('Right takes a card to the next column at the same place, or the last, and back with Left; nothing changes while it is held', async () => {
  await mount(column('a', 'ABC') + column('b', 'D') + column('c', ''));
  lift('C');
  key('ArrowRight');
  assert.equal(board(), 'A B C|D|', 'CONTROL: held');
  assert.equal(host.getAttribute('data-vera-sorting'), 'keyboard');
  drop();
  assert.equal(board(), 'A B|D C|');
  assert.deepEqual(log, ['beforekanbanchange C a 2 b 1 keyboard', 'kanbanchange C a 2 b 1 keyboard']);
  assert.equal(document.activeElement === handle('C'), true, 'focus is on its handle');
  lift('A');
  key('ArrowRight');
  key('ArrowRight');
  key('ArrowRight');
  drop();
  assert.equal(board(), 'B|D C|A', 'into the empty one, and no further');
  lift('D');
  key('ArrowLeft');
  key('ArrowDown');
  drop();
  assert.equal(board(), 'B D|C|A');
  assert.equal(host.querySelector('[style]'), null, 'nothing written while it was held is left');
});

test('right to left, the two keys change places', async () => {
  await mount(column('a', 'A') + column('b', ''), 'style="direction:rtl"');
  lift('A');
  key('ArrowRight');
  drop();
  assert.equal(board(), 'A|', 'CONTROL: there is no column on that side');
  lift('A');
  key('ArrowLeft');
  drop();
  assert.equal(board(), '|A');
});

test('Escape puts a card back from another column, and says so; focus that leaves does too', async () => {
  await mount(column('a', 'AB') + column('b', ''));
  lift('A');
  key('ArrowRight');
  key('Escape');
  assert.deepEqual([board(), log, host.hasAttribute('data-vera-sorting')], ['A B|', [], false]);
  assert.deepEqual(await said(), ['A put back, 1 of 2 in a.']);
  lift('A');
  key('ArrowRight');
  document.querySelector('#out').focus();
  assert.equal(board(), 'A B|');
  assert.equal(host.hasAttribute('data-vera-sorting'), false);
});

test('a column that takes nothing is passed over by the keys, and a press there puts the card back and says why; its own cards move', async () => {
  await mount(column('a', 'A') + column('b', 'BC', 'data-closed') + column('c', ''));
  lift('A');
  list('b').click();
  assert.equal(board(), 'A|B C|');
  assert.deepEqual(await said(), ['b takes no cards. A put back.']);
  lift('A');
  key('ArrowRight');
  drop();
  assert.equal(board(), '|B C|A');
  lift('B');
  key('ArrowDown');
  drop();
  assert.equal(board(), '|C B|A');
});

test('two presses: on a card it takes that place, on a column its end; the "no cards" row is no card and no place', async () => {
  await mount(column('a', 'AB') + column('b', 'CD') + column('c', ''));
  list('c').innerHTML = '<li data-vera-part="empty">None</li>';
  await settle();
  lift('A');
  handle('D').closest('li').click();
  assert.equal(board(), 'B|C A D|');
  lift('B');
  list('c').querySelector('li').click();
  assert.equal(board(), '|C A D|B');
  assert.equal(log.at(-1), 'kanbanchange B a 0 c 0 pointer'.replace('pointer', 'keyboard'), 'a click() has no pointer');
  lift('B');
  list('b').click();
  assert.equal(board(), '|C A D B|');
});

test('over its limit a column is marked and the move says so; nothing is refused', async () => {
  await mount(column('a', 'AB') + column('b', 'C', 'data-limit="2"'));
  assert.equal(list('b').hasAttribute('data-vera-over'), false);
  for (const name of ['A', 'B']) {
    lift(name);
    key('ArrowRight');
    drop();
    await settle();
    assert.equal(list('b').hasAttribute('data-vera-over'), name === 'B', name);
  }
  assert.deepEqual((await said()).at(-1), 'B dropped, 1 of 3 in b. b is over its limit of 2.');
  list('b').setAttribute('data-limit', '3');
  await settle();
  assert.equal(list('b').hasAttribute('data-vera-over'), false, 'the limit is read again');
});

test('a page that cancels and moves the card itself: no second event, the place is said; one that only cancels refuses it', async () => {
  await mount(column('a', 'A') + column('b', 'B'));
  const own = (event) => {
    event.preventDefault();
    event.detail.to.list.prepend(event.detail.item);
  };
  host.addEventListener('beforekanbanchange', own);
  lift('A');
  key('ArrowRight');
  drop();
  assert.deepEqual([board(), log.length], ['|A B', 1]);
  assert.deepEqual(await said(), ['A dropped, 1 of 2 in b.']);
  host.removeEventListener('beforekanbanchange', own);
  host.addEventListener('beforekanbanchange', (event) => event.preventDefault());
  lift('A');
  key('ArrowLeft');
  drop();
  await wait(1100);
  assert.equal(board(), '|A B');
  assert.deepEqual(await said(), ['A put back, 1 of 2 in b.']);
});

test('a page whose framework makes the card anew: the one with its id is said, and its handle has focus', async () => {
  await mount(column('a', 'AC') + column('b', 'B'));
  handle('A').closest('li').id = 'card-a';
  host.addEventListener('beforekanbanchange', (event) => {
    event.preventDefault();
    const { item, to } = event.detail;
    item.remove();
    Promise.resolve().then(() => {
      to.list.insertAdjacentHTML('beforeend', card('A').replace('<li>', '<li id="card-a">'));
    });
  });
  const old = handle('A');
  lift('A');
  key('ArrowRight');
  drop();
  const lines = await said();
  assert.equal(board(), 'C|B A');
  assert.deepEqual(lines, ['A dropped, 2 of 2 in b.']);
  assert.deepEqual([handle('A') === old, document.activeElement === handle('A')], [false, true]);
});

test('a card taken away while it is held lets it go, and the board works after', async () => {
  await mount(column('a', 'AB') + column('b', ''));
  lift('A');
  handle('A').closest('li').remove();
  await settle();
  assert.equal(host.hasAttribute('data-vera-sorting'), false);
  lift('B');
  key('ArrowRight');
  drop();
  assert.equal(board(), '|B');
});

test('columns that come later get their role, and all is given back when the element goes', async () => {
  await mount(column('a', 'A', 'data-limit="0"'));
  host.insertAdjacentHTML('beforeend', column('b', 'B', 'role="listbox" data-limit="0"'));
  await settle();
  assert.deepEqual([list('a').getAttribute('role'), list('b').getAttribute('role'), list('a').hasAttribute('data-vera-over')], ['list', 'listbox', true]);
  const gone = list('b');
  const section = gone.closest('section');
  assert.equal(gone.hasAttribute('data-vera-over'), true, 'CONTROL');
  section.remove();
  await settle();
  assert.deepEqual([gone.hasAttribute('data-vera-over'), gone.getAttribute('role')], [false, 'listbox'], 'a column that left the board');
  host.append(section);
  await settle();
  const [a, b] = [list('a'), list('b')];
  host.remove();
  await settle();
  assert.deepEqual([a.hasAttribute('role'), b.getAttribute('role'), a.hasAttribute('data-vera-over')], [false, 'listbox', false]);
});

test('development says what is missing (production is silent)', async () => {
  for (const [markup, code] of [
    ['<p>Nothing</p>', 'kanban-no-column'],
    ['<section aria-label="a"><ul data-column="a"><li>A</li></ul></section>', 'kanban-no-handle'],
    [`<ul data-column="a">${card('A')}</ul>`, 'kanban-no-name'],
    [`<section aria-label="a"><ul data-column="a" data-limit="3.5">${card('A')}</ul></section>`, 'kanban-bad-limit'],
    [`<section aria-label="a"><ul data-column="a" data-limit="-1">${card('A')}</ul></section>`, 'kanban-bad-limit'],
  ]) {
    await mount(markup);
    const lines = warned.filter((line) => line.includes(code));
    assert.equal(lines.length, isProduction ? 0 : 1, `${code}: ${warned.join(' | ')}`);
    assert.equal(warned.length, lines.length, warned.join(' | '));
  }
  await mount(column('a', 'A'));
  assert.deepEqual(warned, [], 'CONTROL');
});
