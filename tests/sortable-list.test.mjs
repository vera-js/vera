/**
 * **<vera-sortable-list> over the author's list**, through its built bundle in jsdom, both builds: presses on a handle
 * (as a click alone, which is all a screen reader may send), the keys, a press on another row, the step buttons, a drag
 * by pointer events over made-up boxes, the cancelable pair of events, what is said, what is written and taken back, and
 * what development warns. jsdom has no layout, touch, real focus on a press or pointer capture: those are the engines'
 * (`tests/browser/sortable-list.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(sortable-list-tag-goes)') ? goes : warned).push(String(args[0]));
console.error = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

/** A column of shown rows, each 40px high with a 4px gap, where the DOM has them: a transform is never in it. */
const ROW = 44;
win.HTMLElement.prototype.getBoundingClientRect = function () {
  const rows = (list) => [...list.children].filter((child) => child.localName === 'li' && !child.hidden);
  const box = (top, bottom) => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top });
  if (this.localName === 'ul' || this.localName === 'ol') return box(0, rows(this).length * ROW - 4);
  if (this.localName !== 'li' || this.hidden) return box(0, 0);
  const top = rows(this.parentElement).indexOf(this) * ROW;
  return box(top, top + 40);
};

const { flush } = await load('core');
await load('vera-components/sortable-list');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  flush();
  await wait(5);
  flush();
};
const row = (name, more = '') => `<li id="${name}"><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}${more}</li>`;
const FOUR = `<ul>${row('Milk')}${row('Bread')}${row('Eggs')}${row('Salt')}</ul>`;
let host;
let heard;
const mount = async (markup = `<vera-sortable-list>${FOUR}</vera-sortable-list>`) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = markup;
  host = document.querySelector('vera-sortable-list');
  heard = [];
  for (const type of ['beforesortablechange', 'sortablechange'])
    host.addEventListener(type, (event) => heard.push([type, event.detail.item.id, event.detail.from, event.detail.to, event.detail.reason, order()]));
  await settle();
  return host;
};
const order = () => [...host.querySelector('ul,ol').children].map((item) => item.id).join(' ');
const item = (name) => document.getElementById(name);
const handle = (name) => item(name).querySelector('[data-vera-part="handle"]');
/** `detail` 0 is a press no pointer made: a key's, a screen reader's. */
const click = (node, detail = 0) => {
  const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail });
  node.dispatchEvent(event);
  return event;
};
const key = (node, name, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
  node.dispatchEvent(event);
  return event;
};
const pointer = (node, type, clientY, more = {}) => {
  const event = new win.MouseEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: 10, clientY, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, ...more });
  Object.defineProperties(event, { pointerId: { value: more.id ?? 1 }, isPrimary: { value: more.primary ?? true } });
  node.dispatchEvent(event);
  return event;
};
/** A frame: the row follows the pointer once in each. */
const frame = () => new Promise((resolve) => win.requestAnimationFrame(() => setTimeout(resolve, 0)));
const spoken = async () => {
  await wait(260);
  const region = document.querySelector('[data-vera-announce="polite"]');
  return region === null ? [] : [...region.children].map((node) => node.textContent);
};
const held = () => [host.getAttribute('data-vera-sorting'), document.querySelector('[data-vera-lifted]')?.id ?? null];
/** Nothing of a move is left on the author's nodes. */
const clean = () => {
  assert.deepEqual(held(), [null, null]);
  for (const node of host.querySelectorAll('li')) assert.ok(!node.style.translate && !node.hasAttribute('style'), node.outerHTML);
};
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);

test('a press on a handle, the arrows, a press: the DOM changes once, at the end, with one pair of events', async () => {
  await mount();
  assert.equal(order(), 'Milk Bread Eggs Salt', 'CONTROL');
  click(handle('Milk'));
  assert.deepEqual(held(), ['keyboard', 'Milk']);
  assert.equal(document.activeElement, handle('Milk'));
  assert.equal(key(handle('Milk'), 'ArrowDown').defaultPrevented, true);
  key(handle('Milk'), 'ArrowDown');
  assert.equal(order(), 'Milk Bread Eggs Salt', 'held: the DOM is as it was');
  assert.equal(item('Milk').style.translate, '0 88px');
  assert.equal(item('Bread').style.translate, '0 -44px');
  assert.ok(!item('Salt').style.translate, 'CONTROL: a row past the place does not move');
  click(handle('Milk'));
  assert.equal(order(), 'Bread Eggs Milk Salt');
  assert.deepEqual(heard, [
    ['beforesortablechange', 'Milk', 0, 2, 'keyboard', 'Milk Bread Eggs Salt'],
    ['sortablechange', 'Milk', 0, 2, 'keyboard', 'Bread Eggs Milk Salt'],
  ]);
  assert.equal(document.activeElement, handle('Milk'), 'focus is on the moved item\'s handle');
  clean();
  assert.deepEqual(warned, []);
});

test('an arrow without an item held, and one with a modifier, are the page\'s', async () => {
  await mount();
  handle('Milk').focus();
  assert.equal(key(handle('Milk'), 'ArrowDown').defaultPrevented, false);
  click(handle('Milk'));
  assert.equal(key(handle('Milk'), 'ArrowDown', { altKey: true }).defaultPrevented, false);
  assert.ok(!item('Milk').style.translate);
  assert.equal(key(handle('Milk'), 'ArrowDown').defaultPrevented, true, 'CONTROL');
  key(handle('Milk'), 'Escape');
});

test('Home, End and the ends of the list', async () => {
  await mount();
  click(handle('Eggs'));
  key(handle('Eggs'), 'End');
  key(handle('Eggs'), 'ArrowDown');
  click(handle('Eggs'));
  assert.equal(order(), 'Milk Bread Salt Eggs');
  click(handle('Eggs'));
  key(handle('Eggs'), 'Home');
  key(handle('Eggs'), 'ArrowUp');
  click(handle('Eggs'));
  assert.equal(order(), 'Eggs Milk Bread Salt');
});

test('Escape puts it back, keeps the key from a dialog, and fires nothing', async () => {
  await mount();
  let reached = 0;
  document.body.addEventListener('keydown', () => reached++);
  key(handle('Milk'), 'Escape');
  assert.equal(reached, 1, 'CONTROL: with nothing held Escape is the page\'s');
  click(handle('Milk'));
  key(handle('Milk'), 'End');
  assert.equal(key(handle('Milk'), 'Escape').defaultPrevented, true);
  assert.equal(reached, 2, 'End reached the page, Escape did not');
  assert.equal(order(), 'Milk Bread Eggs Salt');
  assert.deepEqual(heard, []);
  assert.equal(document.activeElement, handle('Milk'));
  clean();
});

test('a press on another row is the place it goes to, as the rows are seen (no drag and no keys)', async () => {
  await mount(`<vera-sortable-list><ul>${row('Milk')}${row('Bread', ' <a href="#x">more</a>')}${row('Eggs')}${row('Salt')}</ul></vera-sortable-list>`);
  const link = item('Bread').querySelector('a');
  assert.equal(click(link, 1).defaultPrevented, false, 'CONTROL: with nothing held the link is a link');
  click(handle('Salt'), 1);
  assert.equal(click(link, 1).defaultPrevented, true);
  assert.equal(order(), 'Milk Salt Bread Eggs');
  assert.deepEqual(heard.at(-1).slice(0, 5), ['sortablechange', 'Salt', 3, 1, 'pointer']);
  /** Milk is over the third place, so Salt is seen first: a press there puts Milk first again. */
  heard.length = 0;
  click(handle('Milk'), 1);
  key(handle('Milk'), 'ArrowDown');
  key(handle('Milk'), 'ArrowDown');
  click(item('Salt'), 1);
  assert.equal(order(), 'Milk Salt Bread Eggs');
  assert.deepEqual(heard, []);
  clean();
});

test('a press on a row while an item is held moves no focus (CONTROL: with nothing held it may)', async () => {
  await mount();
  const down = () => {
    const event = new win.MouseEvent('mousedown', { bubbles: true, cancelable: true });
    item('Eggs').dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(down(), false);
  click(handle('Milk'));
  assert.equal(down(), true);
});

test('focus leaving the list puts the item back; moving inside it does not', async () => {
  await mount(`<vera-sortable-list>${FOUR}</vera-sortable-list><input id="out">`);
  click(handle('Milk'));
  key(handle('Milk'), 'End');
  handle('Bread').focus();
  assert.deepEqual(held(), ['keyboard', 'Milk'], 'CONTROL');
  item('out').focus();
  clean();
  assert.equal(order(), 'Milk Bread Eggs Salt');
  assert.equal(document.activeElement, item('out'), 'focus is not taken back');
});

test('a held Enter does not pick up and drop by turns (CONTROL: the first is the button\'s own)', async () => {
  await mount();
  assert.equal(key(handle('Milk'), 'Enter').defaultPrevented, false);
  assert.equal(key(handle('Milk'), 'Enter', { repeat: true }).defaultPrevented, true);
});

const STEPS = (name) =>
  `<li id="${name}">${name}<button name="earlier" value="${name}" data-vera-part="earlier" aria-label="Move ${name} up">up</button><button name="later" value="${name}" data-vera-part="later" aria-label="Move ${name} down">down</button></li>`;

test('the step buttons move one place, keep focus, and do not submit their form', async () => {
  await mount(`<form><vera-sortable-list><ol>${STEPS('a')}${STEPS('b')}${STEPS('c')}</ol></vera-sortable-list></form>`);
  let sent = 0;
  document.querySelector('form').addEventListener('submit', (event) => (event.preventDefault(), sent++));
  const button = (name, part) => item(name).querySelector(`[data-vera-part="${part}"]`);
  assert.equal(click(button('a', 'later'), 1).defaultPrevented, true);
  assert.equal(order(), 'b a c');
  assert.equal(document.activeElement, button('a', 'later'));
  click(button('a', 'earlier'));
  assert.equal(order(), 'a b c');
  assert.deepEqual(heard.filter(([type]) => type === 'sortablechange').map((event) => event.slice(2, 5)), [[0, 1, 'pointer'], [1, 0, 'keyboard']]);
  assert.equal(click(button('a', 'earlier')).defaultPrevented, true, 'at the end');
  assert.equal(order(), 'a b c');
  assert.equal(sent, 0);
  host.remove();
  await settle();
  document.querySelector('form').append(host.querySelector('ol'));
  click(button('a', 'later'), 1);
  assert.equal(sent, 1, 'CONTROL: without the element the same button submits');
});

test('canceled, the item stays; a framework that moves it keeps the focus, and is spoken for', async () => {
  await mount();
  host.addEventListener('beforesortablechange', (event) => event.preventDefault(), { once: true });
  click(handle('Milk'));
  key(handle('Milk'), 'ArrowDown');
  click(handle('Milk'));
  assert.equal(order(), 'Milk Bread Eggs Salt');
  assert.equal(heard.some(([type]) => type === 'sortablechange'), false);
  clean();
  assert.doesNotMatch((await spoken()).at(-1) ?? '', /put back/, 'not said before the page has had its time');
  await wait(900);
  assert.match((await spoken()).at(-1), /^Milk put back, 1 of 4/);
  host.addEventListener('beforesortablechange', (event) => {
    event.preventDefault();
    queueMicrotask(() => item('Bread').after(item('Milk')));
  }, { once: true });
  click(handle('Milk'));
  key(handle('Milk'), 'ArrowDown');
  click(handle('Milk'));
  await frame();
  await frame();
  await frame();
  assert.equal(order(), 'Bread Milk Eggs Salt', 'CONTROL: the page moved it');
  assert.equal(document.activeElement, handle('Milk'));
  assert.match((await spoken()).at(-1), /^Milk dropped, 2 of 4/);
});

test('a press said as a move, as WebKit says the first one after a native drag, lifts a row too; no other move does', async () => {
  await mount();
  pointer(handle('Milk'), 'pointermove', 20);
  pointer(handle('Milk'), 'pointermove', 20, { button: 0, buttons: 3 });
  pointer(document, 'pointermove', 85);
  await frame();
  assert.deepEqual(held(), [null, null]);
  pointer(handle('Milk'), 'pointermove', 20, { button: 0, buttons: 1 });
  pointer(document, 'pointermove', 90);
  await frame();
  assert.deepEqual(held(), ['pointer', 'Milk']);
  pointer(document, 'pointerup', 90);
  assert.equal(order(), 'Bread Eggs Milk Salt');
});

test('a drag: nothing under five pixels, then the row follows and the others stand aside, and a release moves it once', async () => {
  await mount();
  pointer(handle('Milk'), 'pointerdown', 20);
  pointer(document, 'pointermove', 23);
  await frame();
  assert.deepEqual(held(), [null, null], 'CONTROL: three pixels are a press');
  pointer(document, 'pointermove', 85);
  assert.deepEqual(held(), ['pointer', 'Milk']);
  assert.ok(!item('Milk').style.translate, 'written in the frame, not in the event');
  await frame();
  assert.equal(item('Milk').style.translate, '0 65px');
  assert.equal(item('Bread').style.translate, '0 -44px');
  assert.ok(!item('Eggs').style.translate, 'CONTROL: 105 is not past the middle of Eggs, 108');
  assert.equal(order(), 'Milk Bread Eggs Salt');
  pointer(document, 'pointermove', 90);
  pointer(document, 'pointerup', 90);
  assert.equal(order(), 'Bread Eggs Milk Salt', 'the last move counts without its frame');
  assert.deepEqual(heard.map((event) => event.slice(0, 5)), [['beforesortablechange', 'Milk', 0, 2, 'pointer'], ['sortablechange', 'Milk', 0, 2, 'pointer']]);
  clean();
  assert.equal(click(handle('Milk'), 1).defaultPrevented, true, 'the release\'s own click is not a press');
  assert.deepEqual(held(), [null, null]);
  click(handle('Milk'), 0);
  assert.deepEqual(held(), ['keyboard', 'Milk'], 'CONTROL: the next press is one');
});

test('a drag is put back by Escape, by pointercancel and by a release nobody heard, and stays within the list', async () => {
  for (const stop of [() => key(document.body, 'Escape'), () => pointer(document, 'pointercancel', 90), () => pointer(document, 'pointermove', 90, { buttons: 0 })]) {
    await mount();
    pointer(handle('Milk'), 'pointerdown', 20);
    pointer(document, 'pointermove', 9000);
    await frame();
    assert.equal(item('Milk').style.translate, '0 132px', 'CONTROL: held, at the end of the list');
    stop();
    clean();
    pointer(document, 'pointerup', 90);
    assert.equal(order(), 'Milk Bread Eggs Salt');
    assert.deepEqual(heard, []);
  }
});

test('a second finger, another button and a disabled handle start nothing', async () => {
  await mount();
  const drag = async (more) => {
    pointer(handle('Milk'), 'pointerdown', 20, more);
    pointer(document, 'pointermove', 90, more);
    await frame();
    const found = held()[0];
    pointer(document, 'pointercancel', 90, more);
    return found;
  };
  assert.equal(await drag({}), 'pointer', 'CONTROL');
  assert.equal(await drag({ button: 2 }), null);
  assert.equal(await drag({ primary: false }), null);
  handle('Milk').disabled = true;
  assert.equal(await drag({}), null);
});

test('a hidden item is counted in the event and passed over in the list; an author\'s own style comes back', async () => {
  await mount(`<vera-sortable-list><ul>${row('a')}<li id="gone" hidden></li>${row('b')}${row('c')}</ul></vera-sortable-list>`);
  item('b').style.color = 'red';
  click(handle('a'));
  key(handle('a'), 'ArrowDown');
  assert.equal(item('b').style.translate, '0 -44px', 'CONTROL: it stood aside');
  click(handle('a'));
  assert.equal(order(), 'gone b a c');
  assert.deepEqual(heard.at(-1).slice(2, 4), [0, 2]);
  assert.equal(item('b').getAttribute('style').replaceAll(' ', ''), 'color:red;');
});

test('the rows changing under a held item let it go (CONTROL: a change elsewhere does not)', async () => {
  await mount();
  click(handle('Milk'));
  key(handle('Milk'), 'End');
  item('Eggs').append('!');
  await settle();
  assert.deepEqual(held(), ['keyboard', 'Milk']);
  item('Eggs').remove();
  await settle();
  clean();
  assert.equal(order(), 'Milk Bread Salt');
});

test('a list inside an item is its own', async () => {
  await mount(`<vera-sortable-list><ul><li id="out">${'<button type="button" data-vera-part="handle" aria-label="Move out"></button>'}<vera-sortable-list id="inner"><ul>${row('x')}${row('y')}</ul></vera-sortable-list></li>${row('last')}</ul></vera-sortable-list>`);
  click(handle('x'));
  assert.deepEqual([host.hasAttribute('data-vera-sorting'), item('inner').getAttribute('data-vera-sorting')], [false, 'keyboard']);
  key(handle('x'), 'ArrowDown');
  click(handle('x'));
  assert.equal([...item('inner').querySelectorAll('li')].map((node) => node.id).join(' '), 'y x');
  assert.equal(order(), 'out last');
  click(item('out').querySelector('button'));
  assert.equal(host.getAttribute('data-vera-sorting'), 'keyboard', 'CONTROL: the outer one works');
});

test('a press in a shadow root inside a handle is a press on the handle', async () => {
  await mount();
  const icon = handle('Milk').appendChild(document.createElement('span'));
  const inside = icon.attachShadow({ mode: 'open' }).appendChild(document.createElement('i'));
  click(inside, 1);
  assert.deepEqual(held(), ['keyboard', 'Milk']);
});

test('canceled, a framework that moves the item late, or at once, is told of rightly: never "put back" first', async () => {
  for (const [name, move] of [['a task of 400 ms', (go) => setTimeout(go, 400)], ['in the listener', (go) => go()]]) {
    await mount();
    host.addEventListener('beforesortablechange', (event) => {
      event.preventDefault();
      move(() => item('Bread').after(item('Milk')));
    }, { once: true });
    click(handle('Milk'));
    key(handle('Milk'), 'ArrowDown');
    click(handle('Milk'));
    const heardOf = [];
    for (let i = 0; i < 4; i++) heardOf.push(...(await spoken()));
    assert.equal(order(), 'Bread Milk Eggs Salt', `CONTROL: ${name}`);
    assert.equal(heardOf.some((text) => text.includes('put back')), false, `${name}: ${heardOf.join(' | ')}`);
    assert.match(heardOf.at(-1), /^Milk dropped, 2 of 4/, name);
    assert.equal(document.activeElement === handle('Milk'), true, name);
  }
});

test('a held handle is aria-pressed, and the author\'s own value comes back at the end (CONTROL: none before)', async () => {
  await mount();
  const pressed = (name) => handle(name).getAttribute('aria-pressed');
  assert.equal(pressed('Milk'), null, 'CONTROL');
  click(handle('Milk'));
  assert.equal(pressed('Milk'), 'true');
  key(handle('Milk'), 'ArrowDown');
  click(handle('Milk'));
  assert.equal(pressed('Milk'), null, 'dropped');
  handle('Salt').setAttribute('aria-pressed', 'false');
  click(handle('Salt'));
  assert.equal(pressed('Salt'), 'true');
  key(handle('Salt'), 'Escape');
  assert.equal(pressed('Salt'), 'false', 'canceled');
});

test('canceled, then another move: the first wait says nothing more', async () => {
  await mount();
  host.addEventListener('beforesortablechange', (event) => event.preventDefault(), { once: true });
  click(handle('Milk'));
  key(handle('Milk'), 'ArrowDown');
  click(handle('Milk'));
  click(handle('Salt'));
  await wait(1100);
  assert.match((await spoken()).at(-1), /^Salt lifted/);
});

test('a drag whose pointer cannot be captured still goes on and ends (CONTROL: the capture was asked for)', async () => {
  await mount();
  let asked = 0;
  handle('Milk').setPointerCapture = () => {
    asked++;
    throw new win.DOMException('gone', 'NotFoundError');
  };
  pointer(handle('Milk'), 'pointerdown', 10);
  pointer(handle('Milk'), 'pointermove', 60);
  await frame();
  assert.equal(asked, 1, 'CONTROL');
  pointer(handle('Milk'), 'pointerup', 60);
  assert.equal(order(), 'Bread Milk Eggs Salt');
  clean();
});

test('what is said: the item\'s name without its controls, the author\'s words, nothing for an empty one, and a name that looks like a word', async () => {
  await mount(`<vera-sortable-list moved-message="" dropped-message="{item} / {position} / {count}"><ul>${row('Milk', '  fresh <select><option>1</option></select>')}${row('Bread')}</ul></vera-sortable-list>`);
  item('Bread').setAttribute('data-vera-label', '$& {count}');
  const before = (await spoken()).length;
  click(handle('Milk'));
  assert.match((await spoken()).at(-1), /^Milk fresh lifted, 1 of 2\. Up and Down/);
  key(handle('Milk'), 'ArrowDown');
  assert.match((await spoken()).at(-1), /^Milk fresh lifted/, 'an empty message says nothing');
  click(handle('Milk'));
  assert.equal((await spoken()).at(-1), 'Milk fresh / 2 / 2');
  click(handle('Bread'));
  click(handle('Bread'));
  assert.equal((await spoken()).at(-1), '$& {count} / 1 / 2');
  assert.ok((await spoken()).length <= before + 1, 'one key: one message at a time');
});

test('the position and the count are said in the page\'s numerals (CONTROL: English above)', async () => {
  await mount(`<vera-sortable-list lang="ar-EG"><ul>${row('Milk')}${row('Bread')}</ul></vera-sortable-list>`);
  const [one, two] = [1, 2].map((n) => new Intl.NumberFormat('ar-EG').format(n));
  assert.notEqual(one, '1', 'CONTROL: this Node has the numerals');
  click(handle('Milk'));
  assert.match((await spoken()).at(-1), new RegExp(`^Milk lifted, ${one} of ${two}\\.`));
});

test('role="list" is ours on a <ul> with no role, and goes with us; an author\'s role and an <ol> are left alone', async () => {
  await mount();
  const list = host.querySelector('ul');
  assert.equal(list.getAttribute('role'), 'list');
  /** Out of the page it is found by no id. */
  const milk = handle('Milk');
  click(milk);
  key(milk, 'End');
  host.remove();
  await settle();
  assert.equal(list.hasAttribute('role'), false);
  clean();
  click(milk);
  clean();
  await mount(`<vera-sortable-list><ul role="menu">${row('a')}</ul></vera-sortable-list>`);
  host.remove();
  await settle();
  assert.equal(host.querySelector('ul').getAttribute('role'), 'menu');
  await mount(`<vera-sortable-list><ol>${row('a')}</ol></vera-sortable-list>`);
  assert.equal(host.querySelector('ol').hasAttribute('role'), false);
  /** A framework that fills the element later, and one that swaps the list. */
  await mount('<vera-sortable-list></vera-sortable-list>');
  host.innerHTML = FOUR;
  await settle();
  const first = host.querySelector('ul');
  assert.equal(first.getAttribute('role'), 'list', 'the list came later');
  host.innerHTML = FOUR;
  await settle();
  assert.deepEqual([host.querySelector('ul').getAttribute('role'), first.hasAttribute('role')], ['list', false], 'the list was swapped');
});

test('development says what keeps it from working, each with its code; production says nothing', async () => {
  const says = async (markup, expected) => {
    await mount(`<vera-sortable-list>${markup}</vera-sortable-list>`);
    assert.deepEqual(codes(), isProduction ? [] : expected, markup);
  };
  await says(FOUR, []);
  await says('<ul></ul>', []);
  await says('<p>none</p>', ['sortable-list-no-list']);
  await says('<ul><li>Milk</li></ul>', ['sortable-list-no-handle']);
  await says('<ul><li><span data-vera-part="handle">=</span>Milk</li></ul>', ['sortable-list-no-handle']);
  await says('<ul><li><button data-vera-part="handle"></button>Milk</li></ul>', ['sortable-list-no-name']);
  await mount();
  const own = win.HTMLElement.prototype.getBoundingClientRect;
  win.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 40 });
  for (let i = 0; i < 4; i++) click(handle('Milk'));
  win.HTMLElement.prototype.getBoundingClientRect = own;
  assert.deepEqual(codes(), isProduction ? [] : ['sortable-list-not-vertical'], 'once');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<ul data-vera-sortable-list>/);
});
