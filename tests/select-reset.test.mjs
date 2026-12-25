/**
 * Where a form's reset takes `<vera-select>`: to what `selected` declares, else to the value it was first drawn with, by the
 * property or the attribute, and never to one written later. In a form, beside a native select: tests/browser/select-empty-value.test.js.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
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
const A = { label: 'Alpha', value: 'a' };
const B = { label: 'Beta', value: 'b' };
const C = { label: 'Gamma', value: 'c' };
const mount = async (setup) => {
  const element = dom.window.document.createElement('vera-select');
  setup(element);
  dom.window.document.body.append(element);
  await frame();
  return element;
};
/** What a reset leaves after another choice: the values, and the names shown for them. */
const reset = async (element, other = 'b') => {
  element.value = other;
  assert.deepEqual([element.value].flat(), [other].flat(), 'CONTROL: another is chosen');
  element.formResetCallback();
  await frame();
  const now = [[element.value].flat(), element.selectedOptions.map(({ label }) => label)];
  element.remove();
  return now;
};

test('a value given as a property before the select is drawn is what a reset goes back to; one written later is not', async () => {
  assert.deepEqual(await reset(await mount((el) => ((el.options = [A, B]), (el.value = 'a')))), [['a'], ['Alpha']], 'before it');
  const later = await mount((el) => (el.options = [A, B]));
  later.value = 'a';
  assert.deepEqual(await reset(later), [[''], []], 'CONTROL: after it, to nothing');
  const twice = await mount((el) => ((el.options = [A, B, C]), (el.value = 'a')));
  twice.value = 'c';
  assert.deepEqual(await reset(twice), [['a'], ['Alpha']], 'the first, and not the last');
});

test('null and undefined give no default; several are one where several are chosen', async () => {
  for (const none of [null, undefined, []]) assert.deepEqual(await reset(await mount((el) => ((el.options = [A, B]), (el.value = none)))), [[''], []], String(none));
  assert.deepEqual(await reset(await mount((el) => (el.setAttribute('multi', ''), (el.options = [A, B, C]), (el.value = ['a', 'c']))), ['b']), [['a', 'c'], ['Alpha', 'Gamma']]);
});

test('options that come after the value: a reset shows their names, by the property and by the attribute', async () => {
  for (const [how, give] of [['property', (el) => (el.value = 'a')], ['attribute', (el) => el.setAttribute('value', 'a')]]) {
    const element = await mount(give);
    element.options = [A, B];
    assert.deepEqual(await reset(element), [['a'], ['Alpha']], how);
  }
});

test('two options `selected` where one can be: the last is chosen, shown, and gone back to, as in a native select; a multi has both', async () => {
  const markup = '<option value="a" selected>Alpha</option><option value="b" selected>Beta</option><option value="c">Gamma</option>';
  const beside = dom.window.document.createElement('select');
  beside.innerHTML = markup;
  for (const light of [false, true]) {
    const element = await mount((el) => ((el.innerHTML = markup), el.toggleAttribute('light', light)));
    assert.equal(element.value, beside.value);
    assert.deepEqual(element.selectedOptions.map(({ label }) => label), [...beside.selectedOptions].map(({ label }) => label));
    assert.equal((element.shadowRoot ?? element).querySelector('[part="value"]').textContent.trim(), 'Beta');
    assert.deepEqual(await reset(element, 'c'), [['b'], ['Beta']]);
  }
  const both = await mount((el) => ((el.innerHTML = markup), el.setAttribute('multi', '')));
  assert.deepEqual(await reset(both, ['c']), [['a', 'b'], ['Alpha', 'Beta']], 'multi');
});

test('an option added to the markup leaves the default where it was; what `selected` declares comes before it', async () => {
  const OPTIONS = '<option value="a">Alpha</option><option value="b">Beta</option>';
  for (const [how, give] of [['property', (el) => (el.value = 'a')], ['attribute', (el) => el.setAttribute('value', 'a')]]) {
    const element = await mount((el) => ((el.innerHTML = OPTIONS), give(el)));
    element.insertAdjacentHTML('beforeend', '<option value="c">Gamma</option>');
    await frame();
    await frame();
    assert.equal(element.options.length, 3, 'CONTROL: the new option was read');
    assert.deepEqual(await reset(element), [['a'], ['Alpha']], how);
  }
  const declared = await mount((el) => ((el.innerHTML = OPTIONS.replace('value="b"', 'value="b" selected')), (el.value = 'a')));
  assert.deepEqual(declared.value, 'a', 'CONTROL: the property is what is chosen at first');
  assert.deepEqual(await reset(declared, 'a'), [['b'], ['Beta']], 'selected');
});

test('a default whose option has left the list, as in a search on a server, keeps its name', async () => {
  for (const [how, give] of [['property', (el) => (el.value = 'a')], ['attribute', (el) => el.setAttribute('value', 'a')]]) {
    const element = await mount((el) => ((el.options = [A, B]), give(el)));
    element.value = 'b';
    element.options = [B, C];
    assert.deepEqual(await reset(element, 'c'), [['a'], ['Alpha']], how);
  }
});

test('a choice changed after a reset does not change the default: the next reset gives the same two', async () => {
  const markup = '<option value="a" selected>Alpha</option><option value="b">Beta</option><option value="c" selected>Gamma</option>';
  for (const [how, give] of [['property', (el) => ((el.options = [A, B, C]), (el.value = ['a', 'c']))], ['selected', (el) => (el.innerHTML = markup)]]) {
    const element = await mount((el) => (el.setAttribute('multi', ''), give(el)));
    element.shadowRoot.querySelector('[part="trigger"]').click();
    await frame();
    for (let round = 0; round < 2; round++) {
      element.formResetCallback();
      await frame();
      assert.deepEqual(element.value, ['a', 'c'], `${how}: reset ${round + 1}`);
      element.shadowRoot.querySelectorAll('[part="option"]')[0].click();
      await frame();
      assert.deepEqual(element.value, ['c'], `${how}: CONTROL, a press took one away`);
    }
    element.remove();
  }
});
