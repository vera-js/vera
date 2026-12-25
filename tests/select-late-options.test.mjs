/**
 * Options that come into `<vera-select>` after it is in the page, as a parser or a framework adds them: read as those drawn with it are.
 * Every row asks the same of a select drawn whole (its control). In a form, on the engines: tests/browser/select-late-options.test.js.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
/** Counted: which selects make an observer is the promise the last rows hold. */
const watches = { made: 0, on: 0 };
const Native = dom.window.MutationObserver;
dom.window.MutationObserver = class extends Native {
  constructor(callback) {
    super(callback);
    watches.made++;
  }
  observe(...args) {
    super.observe(...args);
    if (!this.on) watches.on++;
    this.on = true;
  }
  disconnect() {
    super.disconnect();
    if (this.on) watches.on--;
    this.on = false;
  }
};
for (const key of [
  'window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element',
  'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent',
  'KeyboardEvent', 'FormData', 'MutationObserver',
])
  globalThis[key] = dom.window[key];
const { wire } = await load('core');
const { renderer } = await load('renderer');
const { styles } = await load('styles');
wire([renderer, styles]);
await load('vera-components/select');

const frame = () => new Promise((resolve) => dom.window.requestAnimationFrame(resolve));
const nodes = (markup) => {
  const holder = dom.window.document.createElement('template');
  holder.innerHTML = markup;
  return [...holder.content.children];
};
const make = (setup = () => {}) => {
  const element = dom.window.document.createElement('vera-select');
  element.heard = [];
  for (const type of ['input', 'change']) element.addEventListener(type, () => element.heard.push(type));
  setup(element);
  return element;
};
/** How the options come. Each is given the element and its markup, and leaves it in the page with all of them. */
const WAYS = {
  whole: async (element, markup) => {
    element.append(...nodes(markup));
    dom.window.document.body.append(element);
  },
  'in the same task': async (element, markup) => {
    dom.window.document.body.append(element);
    element.append(...nodes(markup));
  },
  'some tasks later': async (element, markup) => {
    dom.window.document.body.append(element);
    for (let i = 0; i < 3; i++) await frame();
    element.append(...nodes(markup));
  },
  'one at a time': async (element, markup) => {
    dom.window.document.body.append(element);
    for (const node of nodes(markup)) {
      await frame();
      element.append(node);
    }
  },
  /** A script that defines it lands while the parser is in the list: for groups, inside one. */
  'the first there, the rest later': async (element, markup) => {
    const all = nodes(markup);
    const first = all.shift();
    const rest = first.localName === 'optgroup' ? [...first.children].slice(1) : [];
    for (const node of rest) node.remove();
    element.append(first);
    dom.window.document.body.append(element);
    await frame();
    first.append(...rest);
    for (const node of all) {
      await frame();
      element.append(node);
    }
  },
};
/** All a page can see of it: the options, what is chosen, what the trigger shows, and where a reset takes it. */
const said = async (element) => {
  await frame();
  await frame();
  const chosen = () => [[element.value].flat(), element.selectedOptions.map(({ label }) => label)];
  const text = () => element.shadowRoot.querySelector('[part="trigger"]').textContent.replace(/\s+/g, ' ').trim();
  const now = { options: element.options.map(({ value, label, group = null, disabled = false }) => [value, label, group, disabled]), chosen: chosen(), shows: text(), heard: [...element.heard] };
  element.value = 'b';
  element.formResetCallback();
  await frame();
  now.reset = chosen();
  element.remove();
  return now;
};
const PLAIN = '<option value="a">Alpha</option><option value="b">Beta</option><option value="c">Gamma</option>';
const GROUPS = '<optgroup label="First"><option value="a">Alpha</option><option value="b" disabled>Beta</option></optgroup><optgroup label="Second"><vera-option value="c" selected>Gamma</vera-option></optgroup>';
const CASES = {
  'nothing asked': [PLAIN, () => {}],
  'groups, one selected': [GROUPS, () => {}],
  'selected': [PLAIN.replace('"c"', '"c" selected'), () => {}],
  'two selected in a multi': [PLAIN.replace('"a"', '"a" selected').replace('"c"', '"c" selected'), (el) => el.setAttribute('multi', '')],
  'two selected where one can be': [PLAIN.replace('"a"', '"a" selected').replace('"b"', '"b" selected'), () => {}],
  'the value attribute': [PLAIN, (el) => el.setAttribute('value', 'a')],
  'the value attribute, and another selected': [PLAIN.replace('"c"', '"c" selected'), (el) => el.setAttribute('value', 'a')],
  'the value property': [PLAIN, (el) => (el.value = 'a')],
  'the value property, and another selected': [PLAIN.replace('"c"', '"c" selected'), (el) => (el.value = 'a')],
  "the value property '', which no option has, and one selected": [PLAIN.replace('"c"', '"c" selected'), (el) => (el.value = '')],
  "the value property '', and its option": ['<option value="">None</option>' + PLAIN, (el) => (el.value = '')],
  "the value property '', its option, and another selected": ['<option value="">None</option>' + PLAIN.replace('"c"', '"c" selected'), (el) => (el.value = '')],
};

for (const [name, [markup, setup]] of Object.entries(CASES))
  test(`${name}: late options read as those drawn with it`, async () => {
    const read = {};
    for (const [way, bring] of Object.entries(WAYS)) {
      const element = make(setup);
      await bring(element, markup);
      read[way] = await said(element);
    }
    assert.ok(read.whole.options.length >= 3, 'CONTROL: drawn whole it has its options');
    assert.deepEqual(read.whole.heard, [], 'CONTROL: and says nothing of them');
    for (const way of Object.keys(WAYS)) assert.deepEqual(read[way], read.whole, way);
  });

test('light reads its markup once: options that come later are not read, stay where they are, and development says so once', async () => {
  const { warn } = console;
  const heard = [];
  console.warn = (...args) => heard.push(args.join(' '));
  try {
    for (const [way, bring] of Object.entries(WAYS)) {
      heard.length = 0;
      const element = make((el) => el.setAttribute('light', ''));
      await bring(element, PLAIN);
      await frame();
      const left = element.querySelectorAll('option').length;
      assert.equal(element.options.length + left, 3, way);
      assert.equal(left > 0, way !== 'whole', way);
      assert.equal(heard.filter((text) => text.includes('select-light-late')).length, isProduction || way === 'whole' ? 0 : 1, way);
      element.remove();
    }
    heard.length = 0;
    const given = make((el) => el.setAttribute('light', ''));
    dom.window.document.body.append(given);
    given.options = [{ label: 'Alpha', value: 'a' }];
    await frame();
    given.open();
    await frame();
    assert.deepEqual([given.options.length, heard], [1, []], 'CONTROL: given by the property, nothing is said');
    given.remove();
  } finally {
    console.warn = warn;
  }
});

test('a value set after it is in the page, and before its options, holds once they are there', async () => {
  for (const selected of [false, true]) {
    const element = make();
    dom.window.document.body.append(element);
    await frame();
    element.value = 'a';
    for (const node of nodes(selected ? PLAIN.replace('"c"', '"c" selected') : PLAIN)) {
      element.append(node);
      await frame();
    }
    const { chosen, reset } = await said(element);
    assert.deepEqual(chosen, [['a'], ['Alpha']]);
    assert.deepEqual(reset, selected ? [['c'], ['Gamma']] : [[''], []], 'and is no default');
  }
});

test("cleared by '' or null, it stays clear when the markup changes: the `selected` it was drawn with is not chosen again", async () => {
  for (const none of ['', null]) {
    const element = make((el) => el.append(...nodes(PLAIN.replace('"c"', '"c" selected'))));
    dom.window.document.body.append(element);
    await frame();
    assert.equal(element.value, 'c', 'CONTROL: drawn with it');
    element.value = none;
    element.querySelector('option').setAttribute('label', 'First');
    await frame();
    element.append(...nodes('<option value="d">Delta</option>'));
    await frame();
    assert.equal(element.options.length, 4, 'CONTROL: the change was read');
    assert.deepEqual([element.value, element.selectedOptions], ['', []], String(none));
    element.formResetCallback();
    assert.equal(element.value, 'c', 'a reset still goes to it');
    element.remove();
  }
});

/** As drawn whole with `''` asked for and no option of that value: `''` claims nothing, so `selected` has its say. */
test("'' written while it has no options at all waits for its option, and else leaves `selected` its say; null is a choice of nothing", async () => {
  const SELECTED = PLAIN.replace('"c"', '"c" selected');
  for (const [written, markup, value, labels] of [
    ['', SELECTED, 'c', ['Gamma']],
    ['', SELECTED + '<option value="">None</option>', 'c', ['Gamma']],
    ['', '<option value="">None</option>' + SELECTED, '', ['None']],
    [null, SELECTED, '', []],
  ]) {
    const element = make();
    dom.window.document.body.append(element);
    await frame();
    element.value = written;
    for (const node of nodes(markup)) {
      element.append(node);
      await frame();
    }
    assert.deepEqual([element.value, element.selectedOptions.map(({ label }) => label)], [value, labels], `${written}: ${markup.slice(0, 25)}`);
    element.remove();
  }
});

test('a choice made between two late options is kept, one selected or not', async () => {
  const element = make();
  dom.window.document.body.append(element);
  const [a, b, c] = nodes(PLAIN.replace('"c"', '"c" selected'));
  element.append(a, b);
  await frame();
  element.open();
  await frame();
  element.shadowRoot.querySelectorAll('[part="option"]')[1].click();
  await frame();
  assert.equal(element.value, 'b', 'CONTROL: the press chose it');
  element.append(c);
  await frame();
  assert.equal(element.options.length, 3, 'CONTROL: the third was read');
  assert.equal(element.value, 'b');
  assert.deepEqual(element.heard, ['input', 'change'], 'told once, for the press');
  element.remove();
});

test('a reset before the options come leaves `selected` its say', async () => {
  const element = make((el) => el.setAttribute('value', 'a'));
  dom.window.document.body.append(element);
  element.formResetCallback();
  element.append(...nodes(PLAIN.replace('"c"', '"c" selected')));
  await frame();
  assert.equal(element.value, 'c');
  element.remove();
});

test('taken out of the page and put back while it waits: options given meanwhile are read, and later ones', async () => {
  const element = make();
  const [a, b, c] = nodes(PLAIN);
  dom.window.document.body.append(element);
  await frame();
  element.remove();
  await frame();
  element.append(a, b);
  dom.window.document.body.append(element);
  await frame();
  assert.deepEqual(element.options.map(({ value }) => value), ['a', 'b']);
  element.append(c);
  await frame();
  assert.equal(element.options.length, 3);
  element.remove();
});

test('the watch: none where `.options` came first; one while it waits, let go at once by `.options` and by leaving the page', async () => {
  const A = { label: 'Alpha', value: 'a' };
  /** Production makes none for light, which reads its markup once; development makes one, to warn. */
  for (const light of isProduction ? [false] : [false, true]) {
    const bare = (el) => light && el.setAttribute('light', '');
    const count = () => ({ ...watches });
    let before = count();
    const given = make((el) => (bare(el), (el.options = [A])));
    dom.window.document.body.append(given);
    await frame();
    given.options = [A, { label: 'Beta', value: 'b' }];
    await frame();
    const none = watches.made - before.made;
    given.remove();

    before = count();
    const waits = make(bare);
    dom.window.document.body.append(waits);
    assert.equal(watches.made - before.made - none, 1, 'CONTROL: one that waits makes one');
    const on = watches.on;
    waits.options = [A];
    assert.equal(watches.on, on - 1, 'let go in the same task');
    waits.append(...nodes(PLAIN));
    await frame();
    assert.deepEqual(waits.options.map(({ value }) => value), ['a'], 'the property wins');
    assert.equal(waits.value, '');
    waits.remove();


    const leaves = make(bare);
    dom.window.document.body.append(leaves);
    const held = watches.on;
    leaves.remove();
    await frame();
    assert.ok(watches.on < held, 'let go when it leaves');
    /** What else in the element makes one is not this row's, and is the same in both. */
    assert.equal(none, 0, 'none of the select’s own where `.options` came first');
  }
});

/** Each read of the markup asks the element for its children. Past the limit it throws, so a loop between a read and what it draws fails here and does not hang. */
test('a trigger of the page’s own, a `selected` and options that come later: a change is read once, and what is drawn wakes no other read', async () => {
  const element = make((el) => el.append(...nodes('<button type="button" slot="trigger"><span slot="value"></span></button>')));
  let reads = 0;
  const { get } = Object.getOwnPropertyDescriptor(dom.window.Element.prototype, 'children');
  Object.defineProperty(element, 'children', {
    get() {
      if (++reads > 50) throw new Error('the markup is read without end');
      return get.call(this);
    },
  });
  dom.window.document.body.append(element);
  await frame();
  const [a, b, c] = nodes(PLAIN.replace('"b"', '"b" selected'));
  for (const [node, value] of [[a, ''], [b, 'b'], [c, 'b']]) {
    const before = reads;
    element.append(node);
    for (let i = 0; i < 5; i++) await frame();
    assert.equal(reads - before, 1, `one read for ${node.value}`);
    assert.equal(element.value, value);
  }
  assert.equal(element.querySelector('[slot="trigger"]').getAttribute('role'), 'combobox', 'CONTROL: the trigger is stamped');
  assert.equal(element.querySelector('[slot="value"]').getAttribute('data-label'), 'Beta', 'CONTROL: with what is chosen');
  element.remove();
});
