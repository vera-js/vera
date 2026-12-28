/**
 * **What only a browser can say of `data-vd-each`**: that a kept row holds the focus, the caret, what was typed and an
 * iframe's page through every change around it; that the parser leaves the template where a table and a select want
 * their rows; and that nothing in the pattern loads before there is an item. The rows themselves are the node suite's
 * (`tests/directives-each.test.mjs`).
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, settled, stateOf, interactions, expressions } from '../../packages/directives/dist/development/vera-directives.js';
import { each } from '../../packages/directives/dist/development/vera-directives-each.js';
import { until } from './until.js';

wireDirectives([expressions, interactions, each]);

const hosts = [];
const mount = async (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  document.body.append(host);
  hosts.push(host);
  await settled();
  return host;
};
afterEach(async () => {
  for (const host of hosts.splice(0)) host.remove();
  await settled();
});
const items = (...ids) => `[${ids.map((id) => `{ id: ${id}, title: 't${id}' }`).join(', ')}]`;
const FIELDS = `<ul data-vd-state="{ todos: ${items(1, 2, 3, 4)} }"><template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li><input data-vd-sync="todo.title"><span contenteditable>free</span></li></template></ul>`;

it('a kept row holds the focus, the caret and what was typed, whatever happens around it', async () => {
  const host = await mount(FIELDS);
  const state = stateOf(host.firstElementChild);
  const [, , third] = host.querySelectorAll('li');
  const input = third.querySelector('input');
  third.querySelector('span').textContent = 'typed';
  input.focus();
  input.setSelectionRange(1, 2);
  let blurred = 0;
  input.addEventListener('blur', () => blurred++);
  const at = (id) => state.todos.find((one) => one.id === id);
  const lists = [
    () => [at(3)],
    () => [{ id: 8, title: 'new' }, at(3), { id: 9, title: 'last' }],
    () => [at(9), at(8), at(3)],
    () => [at(3), { id: 5, title: 'five' }],
  ];
  for (const list of lists) {
    state.todos = list();
    await settled();
    expect(host.contains(third)).to.equal(true);
    expect(document.activeElement === input, 'the focus').to.equal(true);
    expect([input.selectionStart, input.selectionEnd]).to.deep.equal([1, 2]);
    expect(third.querySelector('span').textContent).to.equal('typed');
  }
  /** Where the engine has no `moveBefore`, a row that has to move itself may lose the focus: none of these had to. */
  expect(blurred).to.equal(0);
  input.setRangeText('X');
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await settled();
  expect(state.todos[0].title).to.equal('tX');
});

it('the row that moves keeps the focus too, where the engine can move an element', async function () {
  if (!('moveBefore' in Element.prototype)) this.skip();
  const host = await mount(FIELDS);
  const state = stateOf(host.firstElementChild);
  const last = host.querySelectorAll('li')[3];
  const input = last.querySelector('input');
  input.focus();
  state.todos = [state.todos[3], state.todos[0], state.todos[1], state.todos[2]];
  await settled();
  expect(host.querySelector('li') === last).to.equal(true);
  expect(document.activeElement === input).to.equal(true);
});

it("an iframe in a row that stays does not load again", async () => {
  const host = await mount(`<ul data-vd-state="{ todos: ${items(1, 2, 3)} }"><template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li><iframe srcdoc="<p>page</p>"></iframe></li></template></ul>`);
  const state = stateOf(host.firstElementChild);
  const frame = host.querySelectorAll('iframe')[1];
  await until(() => frame.contentDocument?.querySelector('p'), 'the frame to load', 5000);
  frame.contentDocument.querySelector('p').textContent = 'kept';
  state.todos = [{ id: 7, title: 'x' }, state.todos[1]];
  await settled();
  expect(host.querySelectorAll('iframe')[1] === frame).to.equal(true);
  expect(frame.contentDocument.querySelector('p').textContent).to.equal('kept');
});

it('rows in a table body, a row of cells and a select, as the parser reads them', async () => {
  const host = await mount(`<table data-vd-state="{ rows: [{ cells: ['a', 'b'] }, { cells: ['c'] }] }"><tbody><template data-vd-each="rows as row"><tr><template data-vd-each="row.cells as cell"><td data-vd-text="cell"></td></template></tr></template></tbody></table>
    <select data-vd-state="{ words: ['x', 'y'] }"><template data-vd-each="words"><option data-vd-text="item"></option></template></select>`);
  expect([...host.querySelectorAll('tbody > tr')].map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent).join())).to.deep.equal(['a,b', 'c']);
  const select = host.querySelector('select');
  expect([...select.options].map((option) => option.value)).to.deep.equal(['x', 'y']);
  expect(select.value).to.equal('x');
});

it('nothing in the pattern loads or runs before there is an item', async () => {
  window.eachRan = [];
  const host = await mount(`<ul data-vd-state="{ rows: null }"><template data-vd-each="rows as row"><li><img src="data:image/gif;base64,AAAA" onerror="eachRan.push('img')"></li></template></ul>
    <img src="data:image/gif;base64,AAAA" onerror="eachRan.push('control')">`);
  await until(() => window.eachRan.length > 0, "the control's error", 5000);
  expect(window.eachRan).to.deep.equal(['control']);
  stateOf(host.firstElementChild).rows = [1];
  await until(() => window.eachRan.includes('img'), "the row's picture", 5000);
  delete window.eachRan;
});

it("a list is drawn while the focus is in a form that has a field named parentNode, in or beside the list (CONTROL: another name)", async () => {
  for (const name of ['q', 'parentNode']) {
    const host = await mount(`<form><input id="in"><div data-vd-untrusted><input type="hidden" name="${name}"></div></form>
      <ul data-vd-state="{ todos: ${items(1, 2)} }"><template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li><form><input class="own"><input type="hidden" name="${name}"></form></li></template></ul>`);
    /** A climb that asks the forms goes round for good: here it ends in an error, so that the row fails and the page lives. */
    let asked = 0;
    for (const field of host.querySelectorAll('[type="hidden"]'))
      Object.defineProperty(field, 'parentNode', {
        get() {
          if (++asked > 50) throw new Error('the climb goes round');
          return this.parentElement;
        },
      });
    const state = stateOf(host.querySelector('ul'));
    for (const [input, count] of [[host.querySelector('#in'), 3], [host.querySelector('.own'), 4]]) {
      input.focus();
      state.todos = [...state.todos, { id: 10 + count, title: 'new' }];
      await settled();
      expect(host.querySelectorAll('li').length, `${name}, ${count}`).to.equal(count);
      expect(document.activeElement === input, `${name}, the focus`).to.equal(true);
    }
  }
});

it('a row that is a form with a button named remove leaves with its item, and with the template (CONTROL: another name)', async () => {
  for (const name of ['q', 'remove']) {
    const host = await mount(`<div data-vd-state="{ todos: ${items(1, 2, 3)} }"><template data-vd-each="todos as todo" data-vd-each-key="todo.id"><form><button type="button" name="${name}" data-vd-text="todo.id"></button></form></template></div>`);
    const state = stateOf(host.firstElementChild);
    const shown = () => [...host.querySelectorAll('form')].map((form) => form.textContent).join('');
    expect(shown(), name).to.equal('123');
    state.todos = [state.todos[2], state.todos[0]];
    await settled();
    expect(shown(), name).to.equal('31');
    host.querySelector('template').removeAttribute('data-vd-each');
    await settled();
    expect(shown(), `${name}, the template no list any more`).to.equal('');
  }
});
