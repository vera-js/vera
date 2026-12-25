/**
 * **`data-vd-each`: an element for every item of a list.** Rows against a plain model over random changes, what a kept
 * row keeps, a row that writes its own item, state of a row's own, lists in lists, and rows a page was served with.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'localStorage',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, settled, stateOf, rejections, renderDirectives, untrusted } = await load('directives');
const { expressions } = await load('directives/expressions');
const { each } = await load('directives/each');
const doc = dom.window.document;
wireDirectives([untrusted, expressions, interactions, each]);
/** The refusals are what some rows read; none may reach the output. */
console.warn = () => {};

const mount = async (markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  doc.body.append(host);
  await settled();
  return host;
};
const rows = (host) => [...host.querySelectorAll('li')];
const texts = (host, what = 'b') => rows(host).map((li) => li.querySelector(what).textContent);
const codes = (host) => [host, ...host.querySelectorAll('*')].flatMap((el) => rejections(el).map((r) => r.code));
const LIST = (state, attributes = 'data-vd-each="todos as todo" data-vd-each-key="todo.id" data-vd-each-index="i"', row = '<b data-vd-text="todo.title"></b><i data-vd-text="i"></i>') =>
  `<ul data-vd-state="${state}"><template ${attributes}><li>${row}</li></template></ul>`;
const THREE = "{ todos: [{ id: 1, title: 'a' }, { id: 2, title: 'b' }, { id: 3, title: 'c' }] }";
const item = (id, title = `t${id}`) => ({ id, title });

test('a row for every item, after the template, with the item and its place', async () => {
  const host = await mount(LIST(THREE));
  assert.deepEqual(texts(host), ['a', 'b', 'c']);
  assert.deepEqual(texts(host, 'i'), ['0', '1', '2']);
  const list = host.firstElementChild;
  assert.equal(list.firstElementChild.localName, 'template', 'the pattern stays');
  assert.deepEqual(codes(host), []);
});

test('[] takes the rows away, null waits, and anything else is refused by name', async () => {
  const host = await mount(LIST(THREE));
  const state = stateOf(host.firstElementChild);
  const kept = rows(host);
  state.todos = null;
  await settled();
  assert.deepEqual(rows(host), kept);
  state.todos = 'abc';
  await settled();
  assert.deepEqual(rows(host), kept);
  assert.deepEqual(codes(host), ['each-not-list']);
  state.todos = [];
  await settled();
  assert.equal(rows(host).length, 0);
  state.todos = [item(9)];
  await settled();
  assert.deepEqual(texts(host), ['t9']);
});

test('by key: a kept row is the same element, and as few as can be move', async () => {
  const host = await mount(LIST('{ todos: [] }'));
  const state = stateOf(host.firstElementChild);
  state.todos = [1, 2, 3, 4, 5].map((id) => item(id));
  await settled();
  const [one, two, three, four, five] = rows(host);
  three.querySelector('b').tabIndex = 0;
  const moved = [];
  const observer = new dom.window.MutationObserver((records) => moved.push(...records.flatMap((r) => [...r.addedNodes])));
  observer.observe(host.firstElementChild, { childList: true });
  state.todos = [item(5), item(1), item(3), item(4), item(6)];
  await settled();
  const now = rows(host);
  assert.deepEqual(now.slice(0, 4), [five, one, three, four]);
  assert.equal(two.isConnected, false);
  assert.deepEqual(texts(host), ['t5', 't1', 't3', 't4', 't6']);
  assert.deepEqual(texts(host, 'i'), ['0', '1', '2', '3', '4']);
  assert.deepEqual(moved, [five, now[4]], 'the one that moved and the new one');
  observer.disconnect();
});

test('a row someone else moved or took out is put where the list says', async () => {
  const host = await mount(LIST('{ todos: [] }'));
  const list = host.firstElementChild;
  const state = stateOf(list);
  const ids = () => texts(host).join();
  const kept = async (disturb) => {
    state.todos = [1, 2, 3, 4].map((id) => item(id));
    await settled();
    const was = rows(host);
    disturb(was);
    state.todos = [...state.todos, item(9)];
    await settled();
    assert.equal(ids(), 't1,t2,t3,t4,t9');
    assert.deepEqual(rows(host).slice(0, 4), was);
  };
  await kept(([one, , three]) => three.after(one));
  await kept(([one, two]) => one.before(two));
  await kept(([, two]) => two.remove());
  await kept(([, two]) => doc.body.append(two));
  await kept(([one]) => list.prepend(one));
  await kept(([one]) => one.after(doc.createElement('hr')));
  state.todos = [];
  await settled();
  assert.equal(rows(host).length, 0);
});

test('the row that has the focus is not the one that moves', async () => {
  const host = await mount(LIST('{ todos: [] }', undefined, '<input><b data-vd-text="todo.title"></b><i data-vd-text="i"></i>'));
  const state = stateOf(host.firstElementChild);
  state.todos = [1, 2, 3, 4, 5].map((id) => item(id));
  await settled();
  const last = rows(host)[4];
  last.querySelector('input').focus();
  const moved = new Set();
  const observer = new dom.window.MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach((node) => moved.add(node))));
  observer.observe(host.firstElementChild, { childList: true });
  state.todos = [5, 1, 2, 6, 3, 4].map((id) => item(id));
  await settled();
  observer.disconnect();
  assert.deepEqual(texts(host), ['t5', 't1', 't2', 't6', 't3', 't4']);
  assert.equal(moved.has(last), false);
  assert.equal(doc.activeElement, last.querySelector('input'));
  assert.equal(moved.size, 5, 'CONTROL: the others moved around it');
});

test('a write from a row whose item is gone is said', async () => {
  const host = await mount(LIST(THREE, undefined, '<b data-vd-text="todo.title"></b><button data-vd-on-click="{ todo.title: \'new\' }"></button>'));
  const state = stateOf(host.firstElementChild);
  state.todos = null;
  await settled();
  host.querySelector('button').click();
  await settled();
  assert.equal(state.todos, null);
  assert.deepEqual(codes(host), ['each-item-gone']);
});

test('without a key the rows are taken in order', async () => {
  const host = await mount(LIST("{ words: ['x', 'y'] }", 'data-vd-each="words"', '<b data-vd-text="item"></b>'));
  assert.deepEqual(texts(host), ['x', 'y']);
  const kept = rows(host);
  stateOf(host.firstElementChild).words = ['z', 'x', 'y'];
  await settled();
  assert.deepEqual(texts(host), ['z', 'x', 'y']);
  assert.deepEqual(rows(host).slice(0, 2), kept);
});

test('random changes: the rows are what a plain model says, and each key keeps its element', async () => {
  let changes = 0;
  for (const seed of extendSeeds([11, 12, 13, 14])) {
    let n = seed;
    const rnd = (below) => ((n = (Math.imul(n, 1103515245) + 12345) >>> 0) >>> 8) % below;
    const host = await mount(LIST('{ todos: [] }'));
    const state = stateOf(host.firstElementChild);
    let model = [];
    let next = 1;
    const own = new Map();
    for (let step = 0; step < 25; step++) {
      const way = rnd(7);
      model = [...model];
      if (way === 0) model.splice(rnd(model.length + 1), 0, ...Array.from({ length: 1 + rnd(4) }, () => item(next++)));
      else if (way === 1) model.splice(rnd(model.length + 1), 1 + rnd(2));
      else if (way === 2) model.reverse();
      else if (way === 3) model.sort((a, b) => a.title.localeCompare(b.title));
      else if (way === 4 && model.length > 1) model.splice(rnd(model.length), 0, ...model.splice(rnd(model.length), 1));
      else if (way === 5 && model.length > 0) { const at = rnd(model.length); model[at] = { ...model[at], title: `n${step}` }; }
      else for (let k = model.length - 1; k > 0; k--) { const j = rnd(k + 1); [model[k], model[j]] = [model[j], model[k]]; }
      /** In the list itself, as an action may, or a new list. */
      if (rnd(3) === 0) state.todos.splice(0, state.todos.length, ...model);
      else state.todos = model;
      await settled();
      changes++;
      assert.deepEqual(texts(host), model.map((one) => one.title), `seed ${seed}, step ${step}`);
      assert.deepEqual(texts(host, 'i'), model.map((_, at) => String(at)), `seed ${seed}, step ${step}`);
      rows(host).forEach((li, at) => {
        const { id } = model[at];
        if (own.has(id)) assert.equal(own.get(id), li, `seed ${seed}, step ${step}: ${id} has another element`);
        own.set(id, li);
      });
      for (const id of [...own.keys()]) if (!model.some((one) => one.id === id)) own.delete(id);
    }
    assert.deepEqual(codes(host), []);
    host.remove();
  }
  assert.ok(changes >= 100, `CONTROL: ${changes} changes`);
});

test('a row writes its own item, and everything that reads the list sees it', async () => {
  localStorage.clear();
  const host = await mount(`<div data-vd-state="{ todos: [{ id: 1, title: 'a', done: false }, { id: 2, title: 'b', done: false }], runs: 0 }" data-vd-persist="todos">
    <u data-vd-watch="{ todos: { runs: runs + 1 } }"></u><s data-vd-text="todos.1.done ? 'yes' : 'no'"></s>
    <ul><template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li>
      <button data-vd-on-click="{ todo.done: !todo.done, todo.seen: true }"></button><input data-vd-sync="todo.title"><b data-vd-text="todo.done ? todo.title + '!' : todo.title"></b>
    </li></template></ul></div>`);
  const state = stateOf(host.firstElementChild);
  const [first, second] = state.todos;
  const kept = rows(host);
  kept[1].querySelector('button').click();
  await settled();
  assert.deepEqual(texts(host), ['a', 'b!']);
  assert.equal(host.querySelector('s').textContent, 'yes');
  assert.deepEqual([second.done, state.todos[1].done, state.todos[1].seen], [false, true, true], 'both writes, and the item held before is as it was');
  assert.equal(state.todos[0], first, 'the other item is the same one');
  assert.deepEqual(rows(host), kept);
  assert.ok(state.runs > 0, 'watch ran');
  const input = kept[0].querySelector('input');
  input.value = 'new';
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await settled();
  assert.deepEqual(texts(host), ['new', 'b!']);
  assert.ok(Object.keys(localStorage).some((key) => localStorage.getItem(key).includes('new')), 'persist saved it');
  assert.deepEqual(codes(host), []);
});

test('a row writes its item twice while the list is being drawn', async () => {
  const host = await mount(LIST(THREE, undefined, '<u data-vd-watch="{ i: { todo.was: i, todo.moved: true } }"></u><b data-vd-text="todo.moved ? todo.title + todo.was : todo.title"></b>'));
  assert.deepEqual(texts(host), ['a', 'b', 'c']);
  const state = stateOf(host.firstElementChild);
  state.todos = [state.todos[2], state.todos[1], state.todos[0]];
  await settled();
  assert.deepEqual(texts(host), ['c0', 'b', 'a2']);
  assert.deepEqual(state.todos.map((one) => [one.was, one.moved]), [[0, true], [undefined, undefined], [2, true]]);
  state.todos = [item(7)];
  await settled();
  assert.deepEqual(texts(host), ['t7'], 'the list is still heard');
  assert.deepEqual(codes(host), []);
});

test('a whole item is written into its list, a word too; its place is not', async () => {
  const host = await mount(LIST("{ words: ['x', 'y'] }", 'data-vd-each="words as word" data-vd-each-index="i"',
    '<b data-vd-text="word"></b><button data-vd-on-click="{ word: word + word }"></button><a data-vd-on-click="{ i: 7 }"></a>'));
  rows(host)[1].querySelector('button').click();
  await settled();
  assert.deepEqual(texts(host), ['x', 'yy']);
  assert.deepEqual([...stateOf(host.firstElementChild).words], ['x', 'yy']);
  assert.deepEqual(codes(host), []);
  rows(host)[1].querySelector('a').click();
  await settled();
  assert.deepEqual(codes(host), ['key-not-writable']);
});

test('a row has state of its own, which stays with it', async () => {
  const host = await mount(`<ul data-vd-state="${THREE}"><template data-vd-each="todos as todo" data-vd-each-key="todo.id">
    <li data-vd-state="{ editing: false, was: todo.title, todo: 1 }"><button data-vd-on-click="{ editing: !editing }"></button><b data-vd-text="editing ? 'edit ' + todo.title : was"></b></li></template></ul>`);
  assert.deepEqual(texts(host), ['a', 'b', 'c']);
  rows(host)[1].querySelector('button').click();
  await settled();
  assert.deepEqual(texts(host), ['a', 'edit b', 'c']);
  const state = stateOf(host.firstElementChild);
  state.todos = [...state.todos].reverse();
  await settled();
  assert.deepEqual(texts(host), ['c', 'edit b', 'a']);
  assert.equal('editing' in state, false, 'nothing of it reached the list\'s state');
  assert.deepEqual([...new Set(codes(host))], ['state-key-given'], 'the item\'s own name is not the row\'s to declare');
});

test('a list in a list: the inner rows read and write through both', async () => {
  const host = await mount(`<div data-vd-state="{ groups: [{ id: 'g', items: [{ id: 1, n: 1 }, { id: 2, n: 2 }] }, { id: 'h', items: [{ id: 1, n: 5 }] }] }">
    <template data-vd-each="groups as group" data-vd-each-key="group.id"><section>
      <template data-vd-each="group.items as one" data-vd-each-key="one.id"><li><b data-vd-text="group.id + one.n"></b><button data-vd-on-click="{ one.n: one.n + 1 }"></button></li></template>
    </section></template></div>`);
  assert.deepEqual(texts(host), ['g1', 'g2', 'h5']);
  const kept = rows(host);
  kept[1].querySelector('button').click();
  await settled();
  assert.deepEqual(texts(host), ['g1', 'g3', 'h5']);
  assert.equal(stateOf(host.firstElementChild).groups[0].items[1].n, 3);
  assert.deepEqual(rows(host), kept);
  assert.deepEqual(codes(host), []);
});

test('a key that is missing or comes twice is said, and the row is still drawn', async () => {
  const host = await mount(LIST("{ todos: [{ id: 1, title: 'a' }, { id: 1, title: 'b' }, { title: 'c' }] }"));
  assert.deepEqual(texts(host), ['a', 'b', 'c']);
  assert.ok(codes(host).length >= 2 && codes(host).every((code) => code === 'each-key'));
});

test('refused by name: no template, two elements, a key of something else, a data-vd-list around it', async () => {
  const refused = async (markup) => {
    const host = await mount(`<ul data-vd-state="${THREE}">${markup}</ul>`);
    return [...new Set(codes(host))].join();
  };
  assert.equal(await refused('<li data-vd-each="todos"></li>'), 'each-pattern');
  assert.equal(await refused('<template data-vd-each="todos"><li></li><li></li></template>'), 'each-pattern');
  assert.equal(await refused('<template data-vd-each="todos"></template>'), 'each-pattern');
  assert.equal(await refused('<template data-vd-each="todos as todo" data-vd-each-key="id"><li></li></template>'), 'each-bad-value');
  assert.equal(await refused('<template data-vd-each="todos of todo"><li></li></template>'), 'each-bad-value');
  assert.equal(await refused('<template data-vd-each="todos as _vdx"><li></li></template>'), 'state-reserved-key');
  assert.equal(await refused('<template data-vd-each="todos" data-vd-each-index="_vdx"><li></li></template>'), 'state-reserved-key');
  assert.equal(await refused('<template data-vd-each="todos" data-vd-each-index="__proto__"><li></li></template>'), 'state-reserved-key');
  assert.equal(await refused('<template data-vd-each="todos as __proto__"><li></li></template>'), 'state-reserved-key');
  for (const index of ['item', 'a.b', '@a', '1']) assert.equal(await refused(`<template data-vd-each="todos" data-vd-each-index="${index}"><li></li></template>`), 'each-bad-value', index);
  const host = await mount(`<ul data-vd-state="${THREE}" data-vd-list="{ sort: 'x' }"><template data-vd-each="todos"><li></li></template></ul>`);
  assert.ok(codes(host).includes('each-with-list'));
});

test('hostile items are text and keys, never markup, a prototype or a handler', async () => {
  const host = await mount(LIST('{ todos: [] }'));
  const state = stateOf(host.firstElementChild);
  const evil = '<img src=x onerror=alert(1)>';
  state.todos = [{ id: evil, title: evil }, { id: '__proto__', title: 'p' }, JSON.parse('{"__proto__":{"title":"no"},"id":"constructor"}')];
  await settled();
  assert.deepEqual(texts(host), [evil, 'p', '']);
  assert.equal(host.querySelector('img'), null);
  assert.equal({}.title, undefined);
  assert.deepEqual(codes(host), []);
});

test('under data-vd-untrusted no list starts, on the template or around it', async () => {
  for (const markup of [`<div data-vd-untrusted>${LIST(THREE)}</div>`, LIST(THREE, 'data-vd-untrusted data-vd-each="todos"')]) {
    const host = await mount(markup);
    assert.equal(rows(host).length, 0);
  }
});

const serve = (markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  globalThis._$ssr$ = true;
  try {
    renderDirectives(host);
  } finally {
    delete globalThis._$ssr$;
  }
  return host.innerHTML;
};

test('served: the rows are written, and the page takes them over as they stand', async () => {
  const markup = LIST(THREE).replace('</ul>', '<li class="last"><b>last</b><i></i></li></ul>');
  const page = serve(markup);
  const parsed = doc.createElement('div');
  parsed.innerHTML = page;
  assert.deepEqual(texts(parsed), ['a', 'b', 'c', 'last']);
  assert.equal(serve(page), page, 'a second pass changes nothing');
  const before = rows(parsed);
  doc.body.append(parsed);
  await settled();
  assert.deepEqual(rows(parsed), before, 'no row was drawn again');
  const state = stateOf(parsed.firstElementChild);
  state.todos = [state.todos[2], { ...state.todos[0], title: 'z' }];
  await settled();
  assert.deepEqual(rows(parsed), [before[2], before[0], before[3]]);
  assert.deepEqual(texts(parsed), ['c', 'z', 'last']);
  assert.deepEqual(codes(parsed), []);
});

test('what stands after the rows is the page\'s own, also where it looks like a row', async () => {
  const LIKE = '<p data-vera-each="1">like the first</p><p data-vera-each="zz">like none</p>';
  const others = (host) => [...host.querySelectorAll('p')].map((p) => p.textContent);
  const both = ['like the first', 'like none'];
  const drawn = await mount(LIST(THREE).replace('</ul>', `${LIKE}</ul>`));
  assert.deepEqual([texts(drawn), others(drawn)], [['a', 'b', 'c'], both], 'drawn here');

  const parsed = doc.createElement('div');
  parsed.innerHTML = serve(LIST(THREE).replace('</ul>', `${LIKE}</ul>`));
  assert.deepEqual([texts(parsed), others(parsed)], [['a', 'b', 'c'], both], 'served');
  const before = rows(parsed);
  doc.body.append(parsed);
  await settled();
  assert.deepEqual([rows(parsed), others(parsed)], [before, both], 'CONTROL: the rows themselves were taken over');

  const state = stateOf(parsed.firstElementChild);
  state.todos = [item(1), item(2), item(3), item(4)];
  await settled();
  const copied = doc.createElement('div');
  copied.innerHTML = parsed.innerHTML;
  assert.deepEqual([rows(copied).length, copied.querySelector('template').getAttribute('data-vera-each')], [4, '4'], 'a copy of the page knows its rows');
  state.todos = [];
  await settled();
  assert.deepEqual([rows(parsed), others(parsed)], [[], both], 'all rows gone');

  const template = drawn.querySelector('template');
  template.removeAttribute('data-vd-each');
  await settled();
  assert.deepEqual([rows(drawn), others(drawn)], [[], both], 'the list taken off');
  template.setAttribute('data-vd-each', 'todos as todo');
  await settled();
  assert.deepEqual([texts(drawn), others(drawn)], [['a', 'b', 'c'], both], 'and on again');
});

test('a list straight after another is never taken for one of its rows, also where the page took a row out itself', async () => {
  const list = (name) => `<template data-vd-each="${name} as one"><li><b data-vd-text="one"></b></li></template>`;
  const host = await mount(`<ul data-vd-state="{ first: ['a', 'b'], second: ['c', 'd'] }">${list('first')}${list('second')}</ul>`);
  const [first, second] = host.querySelectorAll('template');
  assert.deepEqual(texts(host), ['a', 'b', 'c', 'd']);
  const kept = rows(host).slice(2);

  rows(host)[1].remove();
  first.setAttribute('data-vd-each', 'first as one');
  await settled();
  assert.deepEqual([...host.querySelectorAll('template')], [first, second], 'both patterns stand');
  assert.deepEqual(texts(host), ['a', 'b', 'c', 'd'], 'the row the page took out is drawn again');
  assert.deepEqual(rows(host).slice(2), kept, 'and the second list kept its own');
});

test('served: a row with state of its own', () => {
  const parsed = doc.createElement('div');
  parsed.innerHTML = serve(`<ul data-vd-state="${THREE}"><template data-vd-each="todos as todo"><li data-vd-state="{ loud: todo.title + '!' }"><b data-vd-text="loud"></b></li></template></ul>`);
  assert.deepEqual(texts(parsed), ['a!', 'b!', 'c!']);
});

test('served inside a served row', () => {
  const parsed = doc.createElement('div');
  parsed.innerHTML = serve(`<div data-vd-state="{ groups: [{ id: 1, items: ['x', 'y'] }, { id: 2, items: ['z'] }] }">
    <template data-vd-each="groups as group" data-vd-each-key="group.id"><section><template data-vd-each="group.items as one"><li><b data-vd-text="one"></b></li></template></section></template></div>`);
  assert.deepEqual(texts(parsed), ['x', 'y', 'z']);
  assert.equal(parsed.querySelectorAll('section').length, 2);
});

test('taken out of the page and put back, the list goes on with its rows', async () => {
  const host = await mount(LIST(THREE));
  const kept = rows(host);
  const list = host.firstElementChild;
  list.remove();
  await settled();
  host.append(list);
  await settled();
  assert.deepEqual(rows(host), kept);
  stateOf(list).todos = [item(3, 'new'), item(4)];
  await settled();
  assert.deepEqual(texts(host), ['new', 't4']);
  assert.equal(rows(host)[0], kept[2]);
});

test('the template gone, its rows go; its value changed, it reads the other list', async () => {
  const host = await mount(LIST("{ todos: [{ id: 1, title: 'a' }], others: [{ id: 1, title: 'x' }, { id: 2, title: 'y' }] }"));
  const template = host.querySelector('template');
  template.setAttribute('data-vd-each', 'others as todo');
  await settled();
  assert.deepEqual(texts(host), ['x', 'y']);
  template.remove();
  await settled();
  assert.equal(rows(host).length, 0);
});
