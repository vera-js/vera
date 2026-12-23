/**
 * An option whose value is '' ("None", "Any"), chosen by the page: in `<vera-select>` as in the native select beside it.
 * What a form sends and asks for is in tests/browser/select-empty-value.test.js: jsdom has no form-associated elements.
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
const NONE = { label: 'None', value: '' };
const A = { label: 'Alpha', value: 'a' };
const B = { label: 'Beta', value: 'b' };
const mount = async (setup = () => {}) => {
  const element = dom.window.document.createElement('vera-select');
  setup(element);
  dom.window.document.body.append(element);
  await frame();
  return element;
};
const native = (options) => {
  const select = dom.window.document.createElement('select');
  select.append(...options.map(({ label, value }) => new dom.window.Option(label, value)));
  return select;
};
/** What is chosen: the value, and the names of what holds it. */
const said = (element) => [element.value, [...element.selectedOptions].map((option) => option.label)];
const shown = (element) => element.shadowRoot.querySelector('[part="value"]').textContent.trim();

test("value = '' chooses the option whose value is '', as the native select does, and the trigger shows it", async () => {
  for (const options of [[NONE, A, B], [A, NONE, B]]) {
    const element = await mount((el) => ((el.options = options), el.setAttribute('placeholder', 'Pick one')));
    const beside = native(options);
    for (const value of ['a', '', 'b', '']) {
      element.value = value;
      beside.value = value;
      await frame();
      assert.deepEqual(said(element), said(beside), `value = '${value}'`);
      assert.equal(shown(element), said(beside)[1][0]);
    }
    element.remove();
  }
});

test("with no option of value '', '' chooses nothing, and so do null and undefined with one (CONTROL: '' chooses it)", async () => {
  const element = await mount((el) => (el.options = [A, B]));
  element.value = 'a';
  element.value = '';
  assert.deepEqual(said(element), ['', []]);
  element.options = [NONE, A, B];
  assert.deepEqual(said(element), ['', ['None']], 'its option came: chosen');
  for (const nothing of [null, undefined, []]) {
    element.value = 'a';
    element.value = nothing;
    assert.deepEqual(said(element), ['', []], String(nothing));
    element.options = [NONE, B, A].map((option) => ({ ...option }));
    assert.deepEqual(said(element), ['', []], 'and none that comes is chosen for it');
    element.options = [NONE, A, B];
  }
  element.value = '';
  assert.deepEqual(said(element), ['', ['None']], 'CONTROL');
  element.remove();
});

test("a '' given before the element is there, before its options, or by its attribute waits for them (CONTROL: another choice in between ends it)", async () => {
  const early = await mount((el) => ((el.value = ''), (el.options = [NONE, A])));
  assert.deepEqual(said(early), ['', ['None']], 'both before');
  const late = await mount((el) => (el.value = ''));
  late.options = [NONE, A];
  assert.deepEqual(said(late), ['', ['None']], 'the options after');
  const attribute = await mount((el) => el.setAttribute('value', ''));
  attribute.options = [NONE, A];
  assert.deepEqual(said(attribute), ['', ['None']], 'by the attribute');
  const other = await mount((el) => (el.value = ''));
  other.options = [A, B];
  other.value = 'a';
  other.options = [NONE, A];
  assert.deepEqual(said(other), ['a', ['Alpha']], 'CONTROL');
  for (const element of [early, late, attribute, other]) element.remove();
});

test("a reset goes back to an empty option that was the markup's or the attribute's (CONTROL: with none declared, to nothing)", async () => {
  const markup = await mount((el) => (el.innerHTML = '<option value="" selected>None</option><option value="a">Alpha</option>'));
  assert.deepEqual(said(markup), ['', ['None']], 'chosen at first');
  const attribute = await mount((el) => (el.setAttribute('value', ''), (el.options = [NONE, A])));
  const none = await mount((el) => (el.options = [NONE, A]));
  for (const [element, want] of [[markup, ['None']], [attribute, ['None']], [none, []]]) {
    element.value = 'a';
    assert.deepEqual(said(element), ['a', ['Alpha']]);
    element.formResetCallback();
    assert.deepEqual(said(element), ['', want], element === none ? 'CONTROL' : '');
    element.remove();
  }
});

test("where several are chosen, '' is one of them where an option has it, and else none", async () => {
  const element = await mount((el) => (el.setAttribute('multi', ''), (el.options = [NONE, A, B])));
  element.value = ['', 'b'];
  assert.deepEqual(said(element), [['', 'b'], ['None', 'Beta']]);
  element.options = [A, B];
  element.value = ['', 'a'];
  assert.deepEqual(said(element)[1].includes('Alpha'), true);
  element.value = [];
  element.value = ['', 'a'];
  assert.deepEqual(said(element), [['a'], ['Alpha']], 'no row of its own is made for it');
  element.remove();
});
