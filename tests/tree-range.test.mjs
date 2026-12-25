/**
 * **<vera-tree selection="multiple">: a range with Shift**, by a press and by the keys, through its real bundle in jsdom, and
 * `createRanging` beneath it alone. What an engine does with a Shift press by itself (text selected, a window opened) is read in
 * `tests/browser/tree-range.test.js`; listbox's own rows hold the same arithmetic there. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/tree');
const { createRanging } = await import(`../packages/components-utils/dist/${isProduction ? 'vera-components-utils.min.js' : 'development/vera-components-utils.js'}`);

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const SHIFT = { shiftKey: true };
const CTRL = { ctrlKey: true };
let el;
let said;
const mount = async (selection = 'multiple') => {
  doc.body.innerHTML = `<vera-tree aria-label="Files" selection="${selection}"><ul><li id="a"><span>a</span></li><li id="b"><span>b</span><ul><li id="b1"><span>b1</span></li><li id="b2"><span>b2</span></li></ul></li><li id="c"><span>c</span></li><li id="d"><span>d</span></li><li id="e"><a href="#e">e</a></li></ul></vera-tree>`;
  el = doc.body.firstElementChild;
  said = [];
  el.addEventListener('treeselect', ({ detail }) => said.push(`${detail.items.map((item) => item.id).join(' ')} ${detail.reason}`));
  await settle();
};
const byId = (id) => doc.getElementById(id);
const chosen = () => [...el.querySelectorAll('[aria-selected="true"]')].map((item) => item.id).join(' ');
/** A mouse event on an item's label; answers whether its default was prevented. */
const mouse = (type, id, init = {}) => !byId(id).firstElementChild.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, ...init }));
const press = (id, init) => mouse('click', id, init);
const key = (name, init = {}) => doc.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

test('a Shift press adds the range to what Ctrl chose, a nearer one shrinks it, the other way gives back, a plain press clears; the item reached is last', async () => {
  await mount();
  press('a');
  press('d', CTRL);
  assert.equal(chosen(), 'a d', 'CONTROL');
  press('b2', SHIFT);
  assert.equal(chosen(), 'a b2 c d');
  press('c', SHIFT);
  assert.equal(chosen(), 'a c d', 'shorter');
  press('e', SHIFT);
  assert.equal(chosen(), 'a d e', 'the other way, from the same item');
  press('c');
  assert.equal(chosen(), 'c');
  assert.deepEqual(said, ['a pointer', 'a d pointer', 'a d c b2 pointer', 'a d c pointer', 'a d e pointer', 'c pointer']);
});

test('an aria-disabled item is not chosen by a press, a key, a range or Ctrl+A, nor is one inside it, and one served chosen stays (CONTROL: the others are)', async () => {
  await mount();
  byId('b').setAttribute('aria-disabled', 'true');
  byId('d').setAttribute('aria-disabled', 'true');
  byId('d').setAttribute('aria-selected', 'true');
  press('b');
  press('b1');
  byId('b').focus();
  key(' ');
  key('Enter');
  assert.equal(chosen(), 'd');
  assert.deepEqual(said, []);
  press('a', CTRL);
  press('e', SHIFT);
  assert.equal(chosen(), 'a c d e', 'CONTROL: a, c and e');
  press('a');
  assert.equal(chosen(), 'a d', 'a plain press begins anew and leaves it');
  assert.equal(said.at(-1), 'd a pointer', 'and the event names what is chosen');
  byId('a').focus();
  key('a', CTRL);
  assert.equal(chosen(), 'a c d e');
  await mount('single');
  byId('d').setAttribute('aria-disabled', 'true');
  byId('d').setAttribute('aria-selected', 'true');
  press('a');
  assert.deepEqual([chosen(), said.at(-1)], ['a', 'a pointer'], 'CONTROL: in single there is one');
});

test('Space held down turns the item once (CONTROL: pressed again it turns back)', async () => {
  await mount();
  byId('a').focus();
  key(' ');
  key(' ', { repeat: true });
  assert.equal(chosen(), 'a');
  key(' ');
  assert.equal(chosen(), '', 'CONTROL');
});

test('Shift with the arrows and End goes from where focus was, and back; a plain arrow ends the range; Shift+Space is the range from the last one chosen', async () => {
  await mount();
  byId('a').focus();
  key('ArrowDown', SHIFT);
  key('ArrowDown', SHIFT);
  assert.equal(chosen(), 'a b b1');
  key('ArrowUp', SHIFT);
  assert.equal(chosen(), 'a b');
  key('ArrowDown');
  assert.equal(chosen(), 'a b', 'CONTROL: an arrow alone chooses nothing');
  key('ArrowDown', SHIFT);
  assert.equal(chosen(), 'a b b1 b2', 'a new range, beside the old one');
  key('ArrowUp', SHIFT);
  assert.equal(chosen(), 'a b b1');
  key('End', SHIFT);
  assert.equal(chosen(), 'a b b1 b2 c d e');
  press('b1');
  byId('d').focus();
  key(' ', SHIFT);
  assert.equal(chosen(), 'b1 b2 c d');
  key(' ');
  assert.equal(chosen(), 'b1 b2 c', 'CONTROL: Space alone toggles');
});

test('only what can be seen is in a range; an item the last range held is given back though its branch closed since; an anchor out of sight is none', async () => {
  await mount();
  byId('c').hidden = true;
  press('a');
  press('d', SHIFT);
  assert.equal(chosen(), 'a b b1 b2 d', 'not the hidden one');
  byId('b').focus();
  key('ArrowLeft');
  assert.equal(byId('b').getAttribute('aria-expanded'), 'false', 'CONTROL');
  press('a', SHIFT);
  assert.equal(chosen(), 'a');
  key('ArrowDown');
  key('ArrowRight');
  press('b1');
  byId('b').focus();
  key('ArrowLeft');
  press('d', SHIFT);
  assert.equal(chosen(), 'b1 d');
});

test('a canceled range writes nothing, and the next one goes from the same item; nothing is said where nothing changes', async () => {
  await mount();
  press('b1');
  el.addEventListener('beforetreeselect', (event) => event.preventDefault(), { once: true });
  press('d', SHIFT);
  assert.equal(chosen(), 'b1');
  press('c', SHIFT);
  assert.equal(chosen(), 'b1 b2 c');
  const before = said.length;
  press('c', SHIFT);
  assert.equal(said.length, before);
});

test('in multiple a Shift press selects no text and opens no link; without it, and in single, the engine has its way and one item is chosen', async () => {
  await mount();
  assert.deepEqual([mouse('mousedown', 'a', SHIFT), press('e', SHIFT)], [true, true]);
  assert.deepEqual([mouse('mousedown', 'a'), press('e')], [false, false], 'CONTROL');
  await mount('single');
  press('a');
  assert.deepEqual([mouse('mousedown', 'c', SHIFT), press('c', SHIFT)], [false, false]);
  assert.equal(chosen(), 'c');
  key('ArrowUp', SHIFT);
  assert.equal(chosen(), 'c');
});

test('the detail says what was asked for and where a range began, before and after: a press, Ctrl, Shift by a press and by the keys, Ctrl+A, a script\'s own range from it', async () => {
  await mount();
  const asked = [];
  for (const type of ['beforetreeselect', 'treeselect']) el.addEventListener(type, ({ detail: { kind, from } }) => asked.push(`${type === 'treeselect' ? '' : 'before '}${kind} ${from?.id ?? from}`));
  const each = (what) => assert.deepEqual(asked.splice(0), [`before ${what}`, what]);
  press('a');
  each('one null');
  press('c', CTRL);
  each('toggle null');
  press('c', CTRL);
  each('toggle null');
  press('e', SHIFT);
  each('range c');
  press('b', { ...SHIFT, ...CTRL });
  each('range c');
  byId('d').focus();
  key('ArrowDown', SHIFT);
  each('range d');
  key(' ');
  each('toggle null');
  key('Enter');
  each('one null');
  key('a', CTRL);
  each('all null');
  await mount('single');
  el.addEventListener('treeselect', ({ detail: { kind, from } }) => asked.push(`${kind} ${from}`));
  press('a', SHIFT);
  assert.deepEqual(asked, ['one null'], 'single has no range');
});

test('createRanging: the anchor is dropped when it is gone, and a range begins where the key left', () => {
  const on = new Set(['x']);
  const range = createRanging(() => on);
  const is = (items, item, left) => [...range.to(items, item, left)].map(([each, want]) => (want ? each : `-${each}`)).join(' ');
  const all = ['a', 'b', 'c', 'd'];
  assert.equal(is(all, 'c'), 'c', 'nothing was chosen first');
  range.start('b');
  assert.equal(is(all, 'd'), 'b c d');
  assert.equal(is(all, 'c'), 'b c -d');
  range.start('a');
  assert.equal(is(all.slice(1), 'c'), 'c', 'the anchor is gone');
  assert.equal(is(all, 'b', 'a'), 'a b', 'from where the key left, since no range reached it');
  assert.equal(is(all, 'a', 'b'), 'a -b', 'and it goes on from there');
  on.add('d');
  range.end();
  assert.equal(is(all, 'd'), 'a b c d');
  assert.equal(is(all, 'a'), 'a -b -c d', 'd was chosen before this range');
  assert.equal(range.from(), 'a', 'where it began: the key left it, and every range since is from there');
  range.start(null);
  assert.equal(range.from(), null);
});

test('a range with the keys begins at the item focus left, not at the one chosen last', async () => {
  await mount();
  press('a');
  byId('c').focus();
  key('ArrowDown', SHIFT);
  assert.equal(chosen(), 'a c d', 'b, b1 and b2 lie between and were not asked for');
});

test('Ctrl+A keeps a disabled item\'s choice out of sight, in a closed branch and filtered away, and unchooses the others there (CONTROL: they were chosen)', async () => {
  const served = async () => {
    await mount();
    press('b1', CTRL);
    byId('b2').setAttribute('aria-disabled', 'true');
    byId('b2').setAttribute('aria-selected', 'true');
    assert.equal(chosen(), 'b1 b2', 'CONTROL');
  };
  await served();
  el.expand(byId('b'), false);
  byId('a').focus();
  key('a', CTRL);
  assert.equal(chosen(), 'a b b2 c d e');
  assert.equal(said.at(-1), 'b2 a b c d e keyboard', 'and the event names it');
  await served();
  el.filter('c');
  await settle();
  byId('c').focus();
  key('a', CTRL);
  assert.equal(chosen(), 'b2 c');
});

test('without selection, Enter or Space held down turns a branch once, and the page never has the key (CONTROL: pressed again it turns back)', async () => {
  await mount('');
  const open = () => byId('b').getAttribute('aria-expanded');
  byId('b').focus();
  for (const name of ['Enter', ' ']) {
    assert.equal(open(), 'true');
    key(name);
    assert.deepEqual([key(name, { repeat: true }), open()], [false, 'false'], JSON.stringify(name));
    key(name);
    assert.equal(open(), 'true', 'CONTROL');
  }
});
