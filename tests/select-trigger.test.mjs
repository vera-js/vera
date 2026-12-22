/**
 * **<vera-select>'s combobox trigger and search line** (`src/select/trigger.ts`): the part select keeps when the
 * selection behavior lives in `@verajs/hooks/selectable`. A slotted trigger is wired once per node, stamped the moment
 * it arrives, and kept current in the SAME TASK as every write that changes what it shows, wherever that write began:
 * the trigger's own keys, the menu's keys, a row click, or an outside dismissal. The hook reaches select only
 * through its synchronous `changed` callback, so these rows go red when a write site stops calling it.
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
]) {
  globalThis[key] = dom.window[key];
}

const { wire } = await load('core');
const { renderer } = await load('renderer');
const { styles } = await load('styles');
wire([renderer, styles]);
await load('vera-components/select');
const frame = () => new Promise((resolve) => dom.window.requestAnimationFrame(resolve));
const root = (element) => element.shadowRoot ?? element;
const part = (element, name) => root(element).querySelector(`[part="${name}"]`);
const key = (target, name) =>
  target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));

const OPTIONS = [
  { label: 'Alpha', value: 'a' },
  { label: 'Beta', value: 'b' },
  { label: 'Gamma', value: 'g', disabled: true },
];

/** A select with a slotted trigger (and a slotted value inside it), rendered and wired. */
const slottedSelect = async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('aria-label', 'Letter');
  element.innerHTML = '<button slot="trigger"><span slot="value"></span></button>';
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  const trigger = element.querySelector('[slot="trigger"]');
  const value = element.querySelector('[slot="value"]');
  assert.equal(trigger.getAttribute('role'), 'combobox', 'CONTROL: the slotted trigger was wired');
  return { element, trigger, value };
};

test('a slotted trigger is stamped once it arrives, its value node stamped and never rewritten', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('aria-label', 'Letter');
  element.innerHTML = '<button slot="trigger"><span slot="value">mine</span></button>';
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  element.value = 'a';
  await frame();
  const trigger = element.querySelector('[slot="trigger"]');
  const value = element.querySelector('[slot="value"]');
  assert.equal(trigger.getAttribute('role'), 'combobox');
  assert.equal(trigger.getAttribute('aria-haspopup'), 'listbox');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(trigger.getAttribute('data-state'), 'closed');
  assert.equal(value.getAttribute('data-label'), 'Alpha', 'the value node carries the label as data');
  assert.equal(value.textContent, 'mine', "the slotted node's children are untouched: you slot it, you own it");
  trigger.click();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'the slotted trigger drives the same handlers');
  element.remove();
});

test('re-slotting a trigger away and back never double-wires it', async () => {
  const { element, trigger: a } = await slottedSelect();
  const b = dom.window.document.createElement('button');
  b.slot = 'trigger';
  a.remove();
  element.append(b);
  await frame();
  assert.equal(b.getAttribute('role'), 'combobox', 'CONTROL: the second trigger was wired');
  b.remove();
  element.append(a); // back again: the A → B → A shuffle
  await frame();
  a.click();
  assert.equal(a.getAttribute('aria-expanded'), 'true', 'one click, one toggle: duplicate listeners would cancel out');
  element.remove();
});

test("Escape closes the menu with the slotted trigger's aria-expanded false in the same task", async () => {
  const { element, trigger } = await slottedSelect();
  trigger.click();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL: open, stamped');
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(trigger.getAttribute('aria-expanded'), 'false', 'stamped before any flush: the close began in the hook');
  assert.equal(trigger.getAttribute('data-state'), 'closed');
  element.remove();
});

test("a row click commits with the slotted value's label current in the same task", async () => {
  const { element, trigger, value } = await slottedSelect();
  trigger.click();
  await frame();
  const row = root(element).querySelector('[part~="option"][data-index="1"]');
  assert.ok(row, 'CONTROL: the menu rendered its rows');
  row.click();
  assert.equal(value.getAttribute('data-label'), 'Beta', 'stamped before any flush: the commit began in the hook');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false', 'and the single-mode close with it');
  element.remove();
});

test('Enter in the open menu picks and closes, the slotted trigger stamped in the same task', async () => {
  const { element, trigger, value } = await slottedSelect();
  key(trigger, 'ArrowDown');
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL: ArrowDown opened it');
  key(trigger, 'Enter');
  assert.equal(value.getAttribute('data-label'), 'Alpha', 'the pick, stamped');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false', 'the close, stamped');
  element.remove();
});

test('a warm typeahead buffer keeps Space a character on the trigger', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('aria-label', 'Letter');
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  const trigger = part(element, 'trigger');
  key(trigger, 'b');
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL: a typed letter opened the menu');
  key(trigger, ' ');
  await frame();
  assert.equal(element.selectedOptions.length, 0, 'mid-typeahead Space picked nothing');
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'and closed nothing: it joined the type buffer');
  element.remove();
});

test('one typeahead buffer: a word begun on the closed trigger finishes in the open menu', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('aria-label', 'Flavor');
  dom.window.document.body.append(element);
  element.options = [
    { label: 'Pineapple', value: 'pine' },
    { label: 'Pistachio', value: 'pist' },
    { label: 'Plum', value: 'plum' },
  ];
  await frame();
  const trigger = part(element, 'trigger');
  key(trigger, 'p');
  key(trigger, 'i');
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL: the first letter opened the menu');
  key(trigger, 's');
  key(trigger, 'Enter');
  await frame();
  assert.deepEqual(element.selectedOptions.map((option) => option.value), ['pist'], '"pis" is one word: Pistachio');
  element.remove();
});
