/**
 * **<vera-tree>: a move between two items, in jsdom, through the built bundle, both builds**: `moveInto` with `before`, the keys and the drag of
 * `movable="between"`, what is said, a pointer-only button in a label, and a branch with nothing in it. jsdom has no layout, so the rows about the pointer read boxes this file
 * makes up, a row every 20 px and 20 px a level; the engines' own drag is `tests/browser/tree-between.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
/** But for the line that the tag goes away, which `tree.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(tree-tag-goes)') || said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/tree');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const item = (id, inner = '', attributes = '') => `<li id="${id}" ${attributes}><span>${id}</span>${inner}</li>`;
const PAGES =
  '<ul>' +
  item('a') +
  item('b', `<ul>${item('b1')}${item('b2', `<ul>${item('c1')}</ul>`)}${item('b3')}</ul>`) +
  item('d', `<ul>${item('d1')}</ul>`, 'aria-expanded="false"') +
  item('z', '<ul data-vera-lazy></ul>', 'aria-expanded="false"') +
  item('e') +
  '</ul>';
const START = 'a b[b1 b2[c1] b3] d[d1] z[] e';
const byId = (id) => doc.getElementById(id);
const nodeOf = (id) => (id === null ? null : byId(id));
const idOf = (node) => (node === null ? 'null' : node.id);
/** What was announced since the last call, once the announcer has written it, taken out so that the next call starts empty. */
const heard = async () => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const messages = [...doc.querySelectorAll('[data-vera-announce] > *')];
  for (const message of messages) message.remove();
  return messages.map((message) => message.textContent);
};
let el;
let log;
const mount = async (attributes = 'movable="between"', pages = PAGES, dir = 'ltr') => {
  for (const old of doc.querySelectorAll('.holder')) old.remove();
  await settle();
  await heard();
  said.length = 0;
  const holder = doc.createElement('div');
  holder.className = 'holder';
  holder.dir = dir;
  holder.innerHTML = `<vera-tree aria-label="Pages" ${attributes}>${pages}</vera-tree>`;
  doc.body.append(holder);
  await settle();
  el = holder.firstElementChild;
  log = [];
  for (const type of ['beforetreemove', 'treemove'])
    el.addEventListener(type, ({ detail: { items, to, before, reason } }) => log.push(`${type} ${items.map(({ id }) => id).join('+')} ${idOf(to)} ${idOf(before)} ${reason}`));
};
/** The whole tree as ids, a branch's items in brackets. */
const shape = (list = el.firstElementChild) =>
  [...list.children].map((each) => each.id + (each.querySelector(':scope > ul') ? `[${shape(each.querySelector(':scope > ul'))}]` : '')).join(' ');
/** A key on an item that has the focus; answers whether its default was prevented. */
const key = (id, name, init = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  byId(id).focus();
  byId(id).dispatchEvent(event);
  return event.defaultPrevented;
};
const alt = (id, way, init = {}) => key(id, `Arrow${way}`, { altKey: true, ...init });
const move = (ids, to, before) => el.moveInto(ids.map(byId), nodeOf(to), nodeOf(before));
const choose = (...ids) => {
  for (const id of ids) byId(id).setAttribute('aria-selected', 'true');
};

/* ── moveInto ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

test('moveInto with before: in front of it, in a branch and at the top, in the order given, with both events and the positions', async () => {
  await mount('');
  assert.equal(shape(), START, 'CONTROL');
  assert.equal(move(['e'], 'b', 'b2'), true);
  assert.equal(shape(), 'a b[b1 e b2[c1] b3] d[d1] z[]');
  assert.deepEqual(log.splice(0), ['beforetreemove e b b2 script', 'treemove e b b2 script']);
  assert.deepEqual(['aria-level', 'aria-posinset', 'aria-setsize'].map((name) => byId('e').getAttribute(name)), ['2', '2', '4'], 'at once');
  assert.equal(move(['e', 'a'], null, 'd'), true);
  assert.equal(shape(), 'b[b1 b2[c1] b3] e a d[d1] z[]');
  assert.equal(log[1], 'treemove e+a null d script');
  assert.deepEqual(said, []);
});

test('moveInto: with before one of the items, the next that stays is meant and told; null is the end, also for one that is in the branch, and left out it stays there', async () => {
  await mount('');
  assert.equal(move(['a', 'b'], null, 'a'), false, 'in front of d, where they are');
  assert.equal(move(['b', 'a'], null, 'a'), true);
  assert.deepEqual([shape(), log[1]], ['b[b1 b2[c1] b3] a d[d1] z[] e', 'treemove b+a null d script']);
  assert.equal(move(['a'], null, null), true);
  assert.deepEqual([shape(), log[3]], ['b[b1 b2[c1] b3] d[d1] z[] e a', 'treemove a null null script']);
  assert.equal(el.moveInto([byId('b1')], byId('b')), false, 'left out');
  assert.equal(log.length, 4, 'and nothing is told');
  assert.equal(move(['b1'], 'b', null), true);
  assert.equal(shape(), 'b[b2[c1] b3 b1] d[d1] z[] e a');
  assert.equal(move(['z', 'e', 'a'], null, 'e'), false, 'all to the end, where they are');
});

test('moveInto refuses, with no event: before that is not directly there, the same order, into itself', async () => {
  await mount('');
  for (const [ids, to, before] of [
    [['e'], 'b', 'c1'],
    [['e'], 'b', 'a'],
    [['e'], null, 'b1'],
    [['a'], null, 'b'],
    [['a'], null, 'a'],
    [['e'], null, null],
    [['b1', 'b2'], 'b', 'b3'],
    [['b'], 'b', 'b1'],
    [['b'], 'b2', 'c1'],
    [['e'], 'a', null],
    [[], null, 'a'],
  ])
    assert.equal(move(ids, to, before), false, `${ids} to ${to} before ${before}`);
  assert.equal(el.moveInto([byId('e')], null, doc.createElement('li')), false, 'before is of no tree');
  assert.deepEqual([shape(), log], [START, []]);
  assert.equal(move(['b2', 'b1'], 'b', 'b3'), true, 'CONTROL, the same two in another order');
  assert.equal(shape(), 'a b[b2[c1] b1 b3] d[d1] z[] e');
});

test('canceled, or with before taken away by the page in the event, nothing moves', async () => {
  await mount('');
  el.addEventListener('beforetreemove', (event) => event.preventDefault(), { once: true });
  assert.equal(move(['e'], null, 'b'), false);
  assert.equal(shape(), START);
  el.addEventListener('beforetreemove', () => byId('b1').remove(), { once: true });
  assert.equal(move(['e'], 'b', 'b1'), false);
  assert.equal(shape(), 'a b[b2[c1] b3] d[d1] z[] e');
  assert.deepEqual(log, ['beforetreemove e null b script', 'beforetreemove e b b1 script']);
});

test('one that has the focus keeps it, and a place is said once with its position; a move to the end is said as it was', async () => {
  await mount('');
  byId('b3').focus();
  move(['e', 'b3'], 'b', 'b1');
  assert.equal(doc.activeElement.id, 'b3');
  assert.deepEqual(await heard(), ['2 moved to b, 1 of 4']);
  move(['e'], null, 'b');
  assert.deepEqual(await heard(), ['1 moved to Pages, 2 of 5']);
  move(['a'], 'b', null);
  assert.deepEqual(await heard(), ['1 moved to b'], 'CONTROL, no place');
  el.firstElementChild.removeAttribute('aria-label');
  move(['e'], null, 'z');
  assert.deepEqual(await heard(), ['1 moved, 3 of 4'], 'a tree with no name');
  el.setAttribute('placed-message', '{position}/{total} {place} ({count})');
  move(['c1'], 'b', 'b2');
  assert.deepEqual(await heard(), ['3/5 b (1)'], 'in the page\'s words');
});

test('moveBefore is used where the engine has it, for the items alone', async () => {
  await mount('');
  const calls = [];
  const { prototype } = dom.window.Element;
  prototype.moveBefore = function (node, child) {
    calls.push(`${node.id} ${idOf(child)}`);
    this.insertBefore(node, child);
  };
  try {
    move(['e', 'a'], 'b', 'b2');
    move(['e'], 'b', null);
  } finally {
    delete prototype.moveBefore;
  }
  assert.deepEqual([calls, shape()], [['e b2', 'a b2', 'e null'], 'b[b1 a b2[c1] b3 e] d[d1] z[]']);
});

/* ── the keys ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

test('Alt with Up and Down: one place, by the keyboard, with the focus kept and one message; at the ends nothing, but the key is spent', async () => {
  await mount();
  assert.equal(alt('e', 'Up'), true);
  assert.deepEqual([shape(), log.splice(0), doc.activeElement.id], ['a b[b1 b2[c1] b3] d[d1] e z[]', ['beforetreemove e null z keyboard', 'treemove e null z keyboard'], 'e']);
  assert.deepEqual(await heard(), ['1 moved to Pages, 4 of 5']);
  assert.equal(alt('e', 'Down'), true);
  assert.deepEqual([shape(), log.splice(0)[1]], [START, 'treemove e null null keyboard']);
  assert.equal(alt('b1', 'Down', { repeat: true }), true, 'held down');
  assert.deepEqual([shape(), log.splice(0)[1]], ['a b[b2[c1] b1 b3] d[d1] z[] e', 'treemove b1 b b3 keyboard']);
  await heard();
  assert.deepEqual([alt('a', 'Up'), alt('e', 'Down'), alt('b3', 'Down'), alt('c1', 'Up')], [true, true, true, true]);
  assert.deepEqual([shape(), log, await heard()], ['a b[b2[c1] b1 b3] d[d1] z[] e', [], []]);
});

for (const [dir, into, out] of [['ltr', 'Right', 'Left'], ['rtl', 'Left', 'Right']])
  test(`${dir}: Alt+${into} into the branch above, at its end, opening it; Alt+${out} out, to just after it`, async () => {
    await mount('movable="between"', PAGES, dir);
    assert.equal(alt('d', into), true);
    assert.deepEqual([shape(), log.splice(0)[1], doc.activeElement.id], ['a b[b1 b2[c1] b3 d[d1]] z[] e', 'treemove d b null keyboard', 'd']);
    assert.deepEqual(await heard(), ['1 moved to b, 4 of 4']);
    assert.equal(alt('d', out), true);
    assert.deepEqual([shape(), log.splice(0)[1], doc.activeElement.id], [START, 'treemove d null z keyboard', 'd']);
    alt('c1', out);
    assert.deepEqual([shape(), log.splice(0)[1]], ['a b[b1 b2[] c1 b3] d[d1] z[] e', 'treemove c1 b b3 keyboard']);
    assert.equal(byId('d').getAttribute('aria-expanded'), 'false', 'CONTROL, closed');
    alt('z', into);
    assert.deepEqual([shape(), byId('d').getAttribute('aria-expanded'), doc.activeElement.id], ['a b[b1 b2[] c1 b3] d[d1 z[]] e', 'true', 'z']);
    log.length = 0;
    /** The one above is no branch; there is none above; it is at the top already. All the same the browser goes neither back nor forward. */
    assert.deepEqual([alt('b', into), alt('a', into), alt('a', out), alt('d', out)], [true, true, true, true]);
    assert.deepEqual([alt('e', into, { repeat: true }), log], [true, []], 'nor when held down');
  });

test('Alt with an arrow asks mayMove with the place: refused, nothing moves and that is said; at an end nothing is asked or said', async () => {
  await mount();
  const asked = [];
  el.mayMove = (to, before, items, reason) => {
    asked.push(`${items.map(({ id }) => id).join('+')} ${idOf(to)} ${idOf(before)} ${reason}`);
    return to !== byId('b');
  };
  assert.equal(alt('d', 'Right'), true);
  assert.deepEqual([asked.splice(0), shape(), log, await heard(), doc.activeElement.id], [['d b null keyboard'], START, [], ['Not moved'], 'd']);
  alt('b1', 'Down');
  assert.deepEqual([asked.splice(0), shape(), await heard()], [['b1 b b3 keyboard'], START, ['Not moved']]);
  alt('a', 'Up');
  assert.deepEqual([asked, await heard()], [[], []]);
  alt('e', 'Up');
  assert.deepEqual([asked, log[1]], [['e null z keyboard'], 'treemove e null z keyboard'], 'CONTROL: allowed, it moves');
});

test('a drag between two items asks mayMove with the item it would go in front of', async () => {
  await mount();
  const asked = [];
  el.mayMove = (to, before) => asked.push(`${idOf(to)} ${idOf(before)}`) > 99;
  await laidOut(() => {
    start('e');
    assert.deepEqual([at('dragover', 'a', 0.2), mark(), asked], [false, '', ['null a']]);
    end('e');
  });
});

test('Alt into a lazy branch that is not loaded: the item leaves the page, and the branch is asked for its items after the move is told', async () => {
  await mount();
  for (const type of ['treeload', 'treetoggle']) el.addEventListener(type, ({ detail }) => log.push(`${type} ${detail.item.id}`));
  assert.equal(alt('e', 'Right'), true);
  assert.deepEqual(log, ['beforetreemove e z null keyboard', 'treemove e z null keyboard', 'treetoggle z', 'treeload z']);
  assert.deepEqual([byId('e'), byId('z').getAttribute('aria-busy'), doc.activeElement.id], [null, 'true', 'z']);
  assert.deepEqual(await heard(), ['1 moved to z'], 'it has no position');
});

test('several selected items are gathered in the tree\'s order at the focused one\'s new place, and said once', async () => {
  await mount('movable="between" selection="multiple"');
  choose('e', 'b3', 'b1');
  assert.equal(alt('b3', 'Up'), true);
  assert.deepEqual([shape(), log.splice(0)[1], doc.activeElement.id], ['a b[b1 b3 e b2[c1]] d[d1] z[]', 'treemove b1+b3+e b b2 keyboard', 'b3']);
  assert.deepEqual(await heard(), ['3 moved to b, 1 of 4']);
  assert.deepEqual([alt('b3', 'Up'), log], [true, []], 'none that stays is above it');
  alt('b1', 'Down');
  assert.deepEqual([shape(), log.splice(0)[1]], ['a b[b2[c1] b1 b3 e] d[d1] z[]', 'treemove b1+b3+e b null keyboard']);
  alt('e', 'Left');
  assert.deepEqual([shape(), log.splice(0)[1], doc.activeElement.id], ['a b[b2[c1]] b1 b3 e d[d1] z[]', 'treemove b1+b3+e null d keyboard', 'e']);
  alt('a', 'Down');
  assert.equal(log[1], 'treemove a null b1 keyboard', 'CONTROL, one that is not selected goes alone');
});

test('the keys step over an item the page hid', async () => {
  await mount('movable="between"', PAGES.replace('<li id="d"', '<li hidden id="d"'));
  alt('z', 'Up');
  assert.equal(shape(), 'a z[] b[b1 b2[c1] b3] d[d1] e');
  alt('z', 'Down');
  assert.equal(shape(), 'a b[b1 b2[c1] b3] z[] d[d1] e');
});

test('the keys are the page\'s with another modifier, on a bare movable and without one; Ctrl+X and Ctrl+V are as they were', async () => {
  await mount();
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) assert.equal(alt('e', 'Up', init), false, JSON.stringify(init));
  assert.equal(key('b1', 'x', { ctrlKey: true }), true);
  assert.equal(key('b3', 'v', { ctrlKey: true }), true);
  assert.deepEqual([shape(), log], [START, []], 'it is in that branch');
  key('d', 'v', { ctrlKey: true });
  assert.deepEqual([shape(), log[1]], ['a b[b2[c1] b3] d[d1 b1] z[] e', 'treemove b1 d null keyboard']);
  assert.equal((await heard()).at(-1), '1 moved to d', 'and said as it was');
  for (const attributes of ['movable', '']) {
    await mount(attributes);
    assert.deepEqual([alt('e', 'Up'), alt('d', 'Right'), shape(), log], [false, false, START, []], attributes);
  }
});

test('while a filter is on Alt with an arrow moves nothing and is spent; with it off again it moves (CONTROL)', async () => {
  await mount();
  el.filter('b');
  assert.deepEqual([alt('b3', 'Up'), alt('b3', 'Left'), shape(), log], [true, true, START, []]);
  el.filter('');
  alt('b3', 'Up');
  assert.equal(shape(), 'a b[b1 b3 b2[c1]] d[d1] z[] e');
});

/* ── the drag ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

const ROW = 20;
const WIDTH = 300;
/** The items that are drawn, from the top: a row each. */
const rows = () => [...el.querySelectorAll('li')].filter((each) => each.closest('[hidden]') === null);
/** Runs `work` with boxes in the tree and a hit test over them, and answers how many boxes were read. */
const laidOut = async (work, rtl = false) => {
  const { prototype } = dom.window.Element;
  const real = prototype.getBoundingClientRect;
  let reads = 0;
  prototype.getBoundingClientRect = function () {
    reads++;
    const own = this.closest('li');
    const all = rows();
    let level = 0;
    for (let at = own.parentElement; at !== el; at = at.parentElement) if (at.localName === 'ul') level++;
    const start = (level - 1) * ROW;
    const top = all.indexOf(own) * ROW;
    const height = ROW * (this === own ? all.filter((each) => own.contains(each)).length : 1);
    const [left, right] = rtl ? [0, WIDTH - start] : [start, WIDTH];
    return { top, height, bottom: top + height, left, right, width: right - left };
  };
  doc.elementFromPoint = (x, y) => rows()[Math.floor(y / ROW)]?.firstElementChild ?? null;
  try {
    await work();
  } finally {
    prototype.getBoundingClientRect = real;
    delete doc.elementFromPoint;
  }
  return reads;
};
const fire = (node, type, more = {}) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: { setData() {} }, relatedTarget: null, ...more });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};
/** `part` of the way down an item's row, at `x`; the node under the pointer is its label, or the list whose indent is there. */
const at = (type, id, part, x = WIDTH - 10, list = null) =>
  fire(list === null ? byId(id).firstElementChild : byId(list).querySelector(':scope > ul'), type, { clientX: x, clientY: (rows().indexOf(byId(id)) + part) * ROW });
const mark = () => [...doc.querySelectorAll('[data-vera-drop]')].map((node) => `${node.id || node.localName} "${node.getAttribute('data-vera-drop')}"`).join(', ');
const start = (id) => fire(byId(id).firstElementChild, 'dragstart');
const end = (id) => fire(byId(id).firstElementChild, 'dragend');

test('a drag: a branch is three parts, another item two, and below an open branch is before its first item', async () => {
  await mount();
  await laidOut(() => {
    start('e');
    const seen = (id, part) => [at('dragover', id, part), mark()];
    assert.deepEqual(seen('b2', 0.2), [true, 'b2 "before"']);
    assert.deepEqual(seen('b2', 0.3), [true, 'b2 ""']);
    assert.deepEqual(seen('b2', 0.7), [true, 'b2 ""']);
    assert.deepEqual(seen('b2', 0.8), [true, 'c1 "before"'], 'open, and it shows items');
    assert.deepEqual(seen('d', 0.8), [true, 'd "after"'], 'closed');
    assert.deepEqual(seen('b1', 0.4), [true, 'b1 "before"']);
    assert.deepEqual(seen('b1', 0.6), [true, 'b1 "after"']);
    assert.deepEqual(seen('z', 0.8), [false, ''], 'it is there already');
    assert.equal(at('drop', 'b1', 0.6), true);
  });
  assert.deepEqual([shape(), log, mark()], ['a b[b1 e b2[c1] b3] d[d1] z[]', ['beforetreemove e b b2 pointer', 'treemove e b b2 pointer'], '']);
  assert.deepEqual(await heard(), ['1 moved to b, 2 of 4']);
});

for (const [dir, x] of [['ltr', (from) => from], ['rtl', (from) => WIDTH - from]])
  test(`${dir}: at the end of a branch the pointer's place picks how deep, up to the level of the next item`, async () => {
    await mount('movable="between"', PAGES, dir);
    await laidOut(() => {
      start('a');
      const seen = (...where) => [at('dragover', ...where), mark()];
      assert.deepEqual(seen('c1', 0.9, x(45)), [true, 'c1 "after"'], 'from its own label on');
      assert.deepEqual(seen('c1', 0.9, x(25), 'b2'), [true, 'b2 "after"'], 'over the indent it is the branch around it');
      assert.deepEqual(seen('c1', 0.9, x(5), 'b'), [true, 'b2 "after"'], 'and no further: b3 comes next');
      assert.deepEqual(seen('b3', 0.9, x(25)), [true, 'b3 "after"']);
      assert.deepEqual(seen('b3', 0.9, x(5), 'b'), [true, 'b "after"']);
      at('drop', 'b3', 0.9, x(5), 'b');
    }, dir === 'rtl');
    assert.deepEqual([shape(), log[1]], ['b[b1 b2[c1] b3] a d[d1] z[] e', 'treemove a null d pointer']);
    await laidOut(() => {
      start('a');
      at('drop', 'c1', 0.9, x(45));
    }, dir === 'rtl');
    assert.deepEqual([shape(), log[3]], ['b[b1 b2[c1 a] b3] d[d1] z[] e', 'treemove a b2 null pointer'], 'the last of its branch: before is null');
  });

test('a drag into the middle of its own branch goes to the end of it, and an item is never put in itself or beside itself with no change', async () => {
  await mount();
  await laidOut(() => {
    start('b1');
    assert.deepEqual([at('dragover', 'b1', 0.2), at('dragover', 'b1', 0.8), at('dragover', 'b2', 0.1), mark()], [false, false, false, '']);
    assert.deepEqual([at('dragover', 'b', 0.5), mark()], [true, 'b ""']);
    end('b1');
    start('b');
    assert.deepEqual([at('dragover', 'b', 0.5), at('dragover', 'b2', 0.1), at('dragover', 'c1', 0.9), at('dragover', 'd', 0.1), mark()], [false, false, false, false, '']);
    end('b');
    start('b1');
    at('drop', 'b', 0.5);
  });
  assert.deepEqual([shape(), log], ['a b[b2[c1] b3 b1] d[d1] z[] e', ['beforetreemove b1 b null pointer', 'treemove b1 b null pointer']]);
});

test('a closed branch opens under a drag that stays on its middle, and not under one at its edge', async () => {
  await mount();
  const open = () => byId('d').getAttribute('aria-expanded');
  await laidOut(async () => {
    start('a');
    at('dragover', 'd', 0.9);
    await new Promise((resolve) => setTimeout(resolve, 900));
    assert.equal(open(), 'false');
    at('dragover', 'd', 0.5);
    await new Promise((resolve) => setTimeout(resolve, 900));
    assert.equal(open(), 'true');
    at('drop', 'd1', 0.2);
  });
  assert.deepEqual([shape(), open()], ['b[b1 b2[c1] b3] d[a d1] z[] e', 'true']);
});

test('a bare movable, a filter, and files know no place between: the edge of a label is into its branch', async () => {
  await mount('movable');
  await laidOut(() => {
    start('e');
    assert.deepEqual([at('dragover', 'b1', 0.1), mark()], [true, 'b ""']);
    assert.deepEqual([at('dragover', 'a', 0.1), mark()], [false, ''], 'at the top it is already');
  });
  await mount('movable="between" accepts-files');
  const files = [];
  el.addEventListener('treefiles', ({ detail }) => files.push(Object.keys(detail).sort().join(' '), idOf(detail.to)));
  await laidOut(() => {
    const dataTransfer = { types: ['Files'], files: [], items: [] };
    const where = { dataTransfer, clientX: 100, clientY: 2 * ROW + 1 };
    assert.deepEqual([fire(byId('b1').firstElementChild, 'dragover', where), mark()], [true, 'b ""']);
    fire(byId('b1').firstElementChild, 'drop', where);
  });
  assert.deepEqual(files, ['entries files to', 'b']);
  el.filter('b');
  await laidOut(() => {
    start('b1');
    assert.deepEqual([at('dragover', 'b2', 0.1), mark()], [true, 'b2 ""']);
    end('b1');
    el.filter('');
    start('b1');
    assert.deepEqual([at('dragover', 'b3', 0.1), mark()], [true, 'b3 "before"'], 'CONTROL, the filter is off');
    end('b1');
  });
});

test('takeDrag: may is asked with the place, once for each, and the drop tells it', async () => {
  await mount();
  const asked = [];
  const told = [];
  el.addEventListener('treedrop', ({ detail }) => told.push(`${detail.data} ${idOf(detail.to)} ${idOf(detail.before)}`));
  const source = doc.body.appendChild(doc.createElement('p'));
  source.className = 'holder';
  const may = (to, before) => {
    asked.push(`${idOf(to)} ${idOf(before)}`);
    return before !== byId('b3');
  };
  source.addEventListener('dragstart', (event) => el.takeDrag(event, 'mine', may), { once: true });
  fire(source, 'dragstart');
  await laidOut(() => {
    for (const part of [0.1, 0.2, 0.3]) at('dragover', 'b1', part);
    assert.deepEqual([asked.splice(0), mark()], [['b b1'], 'b1 "before"']);
    /** One place, at the foot of one item and at the head of the next: the mark goes along, and nothing is asked. */
    at('dragover', 'b1', 0.9);
    assert.deepEqual([asked, mark()], [['b b2'], 'b1 "after"']);
    at('dragover', 'b2', 0.1);
    assert.deepEqual([asked.splice(0), mark()], [['b b2'], 'b2 "before"']);
    assert.deepEqual([at('dragover', 'b3', 0.1), asked.splice(0), mark()], [false, ['b b3'], '']);
    at('dragover', 'd', 0.5);
    at('drop', 'd', 0.1);
  });
  assert.deepEqual([asked, told, shape(), log], [['d null', 'null d'], ['mine null d'], START, []]);
});

test('a branch of a thousand items: a dragover at its end reads four boxes, and under a bare movable none (CONTROL)', async () => {
  await mount();
  byId('b2').querySelector('ul').insertAdjacentHTML('beforeend', Array.from({ length: 1000 }, (_, i) => item(`n${i}`)).join(''));
  await settle();
  const over = (...where) =>
    laidOut(() => {
      start('a');
      at('dragover', 'n999', 0.9, ...where);
    });
  assert.equal(await over(5, 'b2'), 4, 'the branch\'s label and its own box, and the label in the row, for its height and for its level');
  assert.equal(mark(), 'b2 "after"');
  end('a');
  el.setAttribute('movable', '');
  await settle();
  assert.equal(await over(), 0);
  assert.equal(mark(), 'b2 ""');
  end('a');
});

/* ── a pointer-only button in a label, and what is hidden from a screen reader ────────────────────────────────────── */

const DOTS = '<button type="button" tabindex="-1" aria-hidden="true">dots</button>';
test('a press on a pointer-only button takes no focus, chooses nothing and starts no drag, and its click is heard; on the label beside it all three (CONTROL)', async () => {
  await mount('movable selection="single"', PAGES.replace('<span>e</span>', `<span>e${DOTS}</span>`));
  const button = byId('e').querySelector('button');
  let clicks = 0;
  button.addEventListener('click', () => clicks++);
  const press = (node) => {
    fire(node, 'pointerdown');
    const kept = !node.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    const draggable = doc.querySelectorAll('[draggable]').length;
    fire(node, 'pointerup');
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    return [kept, draggable, byId('e').getAttribute('aria-selected'), doc.activeElement.id];
  };
  byId('a').focus();
  assert.deepEqual([press(button), clicks], [[true, 0, 'false', 'a'], 1]);
  assert.deepEqual([press(byId('e').firstElementChild), clicks], [[false, 1, 'true', 'e'], 1]);
});

test('what is aria-hidden in a label is not in the item\'s name: for typing, the filter and the messages', async () => {
  const pages = '<ul><li id="a"><span>alpha</span></li><li id="x"><span><i aria-hidden="true">xx</i> beta <b>two</b>' + `${DOTS}</span><ul></ul></li></ul>`;
  await mount('', pages);
  key('a', 'x');
  assert.equal(doc.activeElement.id, 'a');
  await mount('', pages);
  key('a', 'b');
  assert.equal(doc.activeElement.id, 'x', 'CONTROL, by its name');
  assert.deepEqual([el.filter('dots'), el.filter('beta two')], [0, 1]);
  el.filter('');
  el.moveInto([byId('a')], byId('x'));
  assert.deepEqual(await heard(), ['1 moved to beta two']);
});

/* ── a branch with nothing in it ──────────────────────────────────────────────────────────────────────────────────── */

const LAZY = item('z', '<ul data-vera-lazy></ul>', 'aria-expanded="false"');
/** `f` is empty, and served as closed. */
const EMPTY = `<ul>${item('a')}${item('f', '<ul></ul>', 'aria-expanded="false"')}${item('b', `<ul>${item('b1')}</ul>`)}${LAZY}</ul>`;
/** What an item says of itself, and whether its group is hidden. */
const state = (id) => [byId(id).getAttribute('aria-expanded'), byId(id).querySelector(':scope > ul').hasAttribute('hidden')];
const LEAF = [null, false];
const OPEN = ['true', false];
const CLOSED = ['false', true];
const seen = (id) => rows().includes(byId(id));
const mountEmpty = async (attributes) => {
  await mount(attributes, EMPTY);
  for (const type of ['treetoggle', 'treeload']) el.addEventListener(type, ({ detail }) => log.push(`${type} ${detail.item.id}${type === 'treetoggle' ? ` ${detail.expanded}` : ''}`));
};
const added = (id) => Object.assign(doc.createElement('li'), { id, innerHTML: `<span>${id}</span>` });

test('an empty branch says nothing of being open, whatever it was served with; one with an item and a lazy one do (CONTROL)', async () => {
  await mountEmpty('');
  assert.deepEqual([state('f'), state('b'), state('z')], [LEAF, OPEN, CLOSED]);
  assert.equal(byId('f').querySelector('ul').getAttribute('role'), 'group');
  assert.deepEqual([el.expand(byId('f')), el.expand(byId('f'), false), state('f'), log], [false, false, LEAF, []]);
});

for (const [name, attributes, id, put] of [
  ['a drag into its middle', 'movable="between"', 'a', () =>
    laidOut(() => {
      start('a');
      at('drop', 'f', 0.5);
    })],
  ['Alt with an arrow', 'movable="between"', 'b', () => alt('b', 'Right')],
  ['Ctrl+X and Ctrl+V', 'movable', 'a', () => {
    key('a', 'x', { ctrlKey: true });
    key('f', 'v', { ctrlKey: true });
  }],
  ['moveInto', '', 'a', () => el.moveInto([byId('a')], byId('f'))],
])
  test(`${name} puts an item into an empty branch, which is open then, and a leaf again when it leaves`, async () => {
    await mountEmpty(attributes);
    await put();
    assert.equal(byId(id).parentElement.parentElement.id, 'f');
    assert.deepEqual([state('f'), seen(id)], [OPEN, true], 'at once');
    if (name !== 'moveInto') assert.equal(doc.activeElement.id, id);
    await settle();
    assert.deepEqual([state('f'), log.length], [OPEN, 2], 'the move is told, and no opening');
    el.moveInto([byId(id)], null);
    assert.deepEqual(state('f'), LEAF, 'at once');
    await settle();
    assert.deepEqual([state('f'), log.length], [LEAF, 4]);
  });

test('a drag that stays on an empty branch opens nothing; on a lazy one it does (CONTROL)', async () => {
  await mountEmpty('movable');
  start('a');
  assert.deepEqual([at('dragover', 'f', 0.5), mark()], [true, 'f ""']);
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.deepEqual([state('f'), log], [LEAF, []]);
  at('dragover', 'z', 0.5);
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.deepEqual(log.splice(0), ['treetoggle z true', 'treeload z']);
  end('a');
  assert.deepEqual([log, state('f')], [['treetoggle z false'], LEAF], 'and only that one is closed again');
});

test('Right, Left, Enter, Space and a press on an empty branch are a leaf\'s; on one with an item they toggle (CONTROL)', async () => {
  await mountEmpty('');
  el.moveInto([byId('f')], byId('b'));
  log.length = 0;
  assert.equal(key('f', 'ArrowRight'), true);
  assert.equal(doc.activeElement.id, 'f');
  key('f', 'Enter');
  key('f', ' ');
  const click = (id) => byId(id).firstElementChild.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  click('f');
  key('f', '*');
  assert.deepEqual([state('f'), log], [LEAF, []]);
  key('f', 'ArrowLeft');
  assert.deepEqual([doc.activeElement.id, log], ['b', []], 'to its parent');
  key('b', 'Enter');
  click('b');
  key('b', 'ArrowLeft');
  key('b', 'ArrowRight');
  assert.deepEqual(log, ['treetoggle b false', 'treetoggle b true', 'treetoggle b false', 'treetoggle b true']);
});

test('the page takes the last item out of a closed branch and puts one in later: it is open; one exchanged for another in one task leaves it closed (CONTROL)', async () => {
  await mountEmpty('');
  el.expand(byId('b'), false);
  const group = byId('b').querySelector('ul');
  group.replaceChildren(added('b2'));
  await settle();
  assert.deepEqual([state('b'), seen('b2')], [CLOSED, false], 'CONTROL');
  byId('b2').remove();
  await settle();
  assert.deepEqual(state('b'), LEAF);
  group.append(added('b3'));
  await settle();
  assert.deepEqual([state('b'), seen('b3')], [OPEN, true]);
  group.replaceChildren();
  await settle();
  assert.deepEqual(state('b'), LEAF);
  byId('b').setAttribute('aria-expanded', 'false');
  group.append(added('b4'));
  await settle();
  assert.deepEqual(state('b'), CLOSED, 'said together with the item');
});

test('data-vera-lazy put on an empty branch makes it a closed one that asks; taken off, it is a leaf', async () => {
  await mountEmpty('');
  const group = byId('f').querySelector('ul');
  group.setAttribute('data-vera-lazy', '');
  await settle();
  assert.deepEqual([state('f'), log], [CLOSED, []]);
  el.expand(byId('f'));
  assert.deepEqual(log, ['treetoggle f true', 'treeload f']);
  group.removeAttribute('data-vera-lazy');
  await settle();
  assert.deepEqual([state('f'), byId('f').hasAttribute('aria-busy')], [LEAF, false]);
});

test('a filter opens no empty branch, and one emptied and filled while it is on is open when it goes', async () => {
  await mountEmpty('');
  el.expand(byId('b'), false);
  assert.equal(el.filter('f'), 1);
  assert.deepEqual(state('f'), LEAF);
  assert.equal(el.filter('b1'), 1);
  assert.deepEqual(state('b'), OPEN, 'CONTROL, opened by the filter');
  byId('b1').remove();
  await settle();
  byId('b').querySelector('ul').append(added('n'));
  await settle();
  el.filter('');
  assert.deepEqual([state('b'), seen('n'), state('f')], [OPEN, true, LEAF]);
});
