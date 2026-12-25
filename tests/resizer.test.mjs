/**
 * **`data-vera-resizer` in jsdom**, which has no layout: the target's rect is a stub that reads the property the bar writes. The keys' arithmetic,
 * the bounds, what the bar says, the event, collapsing, and what must do nothing. Drags and real layouts are tests/browser/resizer.test.js's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'ShadowRoot', 'Event', 'CustomEvent', 'KeyboardEvent']) globalThis[key] = dom.window[key];
const doc = dom.window.document;

const heardOnRoot = [];
const { addEventListener } = doc;
doc.addEventListener = function (...args) {
  heardOnRoot.push(args[0]);
  return addEventListener.apply(this, args);
};
const { adopt } = await load('vera-components/resizer');
adopt(doc);
delete doc.addEventListener;

const rect = (left, width, top = 0, height = 40) => ({ left, width, right: left + width, top, height, bottom: top + height });

const hasFlex = (node) => node.getAttribute('style').includes('flex');

/** A flex row: the target is 200 wide until the bar writes, its bar stands after it (or before it, `after`). */
const mount = ({ style = 'min-width:100px;max-width:300px', bar = '', after = false } = {}) => {
  const line = `<div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width" ${after ? 'aria-controls="t"' : ''} ${bar}></div>`;
  const aside = `<aside id="t" style="${style}">x</aside>`;
  doc.body.innerHTML = `<div style="display:flex">${after ? line + aside : aside + line}</div>`;
  const target = doc.querySelector('aside');
  const el = doc.querySelector('[data-vera-resizer]');
  /** By the attribute first: jsdom's `style.flex` still has what `removeProperty('flex')` took off. */
  const width = () => (target.hasAttribute('hidden') ? 0 : (hasFlex(target) && parseFloat(target.style.flexBasis)) || 200);
  target.getBoundingClientRect = () => rect(after ? 10 : 0, width());
  el.getBoundingClientRect = () => rect(after ? 0 : width(), 7);
  const heard = [];
  el.addEventListener('resizerresize', ({ detail }) => heard.push([detail.size, detail.collapsed, detail.reason]));
  return { target, bar: el, heard };
};
/** Whether the key was taken. */
const press = (node, key, init = {}) => !node.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));

test('it listens once in a root, however often it is adopted', () => {
  assert.deepEqual(heardOnRoot, ['pointerdown', 'dblclick', 'keydown', 'focusin', 'beforematch']);
});

test('a bar inside its target resizes it and leaves Enter to the page (CONTROL: beside it, Enter collapses)', () => {
  const beside = mount();
  press(beside.bar, 'Enter');
  assert.equal(beside.target.hasAttribute('hidden'), true, 'CONTROL');
  const { target, bar } = mount({ after: true });
  target.append(bar);
  assert.equal(press(bar, 'Enter'), false);
  assert.equal(target.hasAttribute('hidden'), false);
  press(bar, 'ArrowLeft');
  assert.equal(target.style.flex, '0 0 210px', 'its arrows are as they were');
});

test('an arrow is 10 pixels, with Shift 50: one property, the value said, one event each', () => {
  const { target, bar, heard } = mount();
  assert.equal(target.style.flex, '', 'CONTROL: nothing written before a key');
  assert.equal(press(bar, 'ArrowRight'), true);
  assert.equal(target.style.flex, '0 0 210px');
  press(bar, 'ArrowRight', { shiftKey: true });
  press(bar, 'ArrowLeft');
  assert.deepEqual([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuetext')], ['250', '250 pixels']);
  assert.deepEqual(heard, [[210, false, 'keyboard'], [260, false, 'keyboard'], [250, false, 'keyboard']]);
  assert.equal(press(bar, 'ArrowDown'), false, 'a vertical line leaves the other axis to the page');
});

test('a target after the bar grows as the bar goes the other way', () => {
  const { target, bar } = mount({ after: true });
  press(bar, 'ArrowLeft');
  assert.equal(target.style.flex, '0 0 210px');
  press(bar, 'ArrowRight', { shiftKey: true });
  assert.equal(target.style.flex, '0 0 160px');
});

test('the bounds are the target\'s CSS: Home and End go to them, a step past one says nothing; with no max, End does nothing', () => {
  const { target, bar, heard } = mount();
  press(bar, 'End');
  assert.equal(target.style.flex, '0 0 300px');
  press(bar, 'ArrowRight');
  assert.equal(heard.length, 1);
  assert.equal(target.style.flex, '0 0 300px', 'what it had is put back');
  press(bar, 'Home');
  assert.deepEqual([target.style.flex, bar.getAttribute('aria-valuemin'), bar.getAttribute('aria-valuemax')], ['0 0 100px', '100', '300']);
  const open = mount({ style: 'min-width:50px' });
  press(open.bar, 'End');
  press(open.bar, 'ArrowRight');
  assert.deepEqual([open.heard, open.bar.hasAttribute('aria-valuemax')], [[[210, false, 'keyboard']], false]);
});

test('Enter collapses and Enter brings back the size it had; a held Enter is one, and an arrow on a collapsed one changes nothing', () => {
  const { target, bar, heard } = mount();
  press(bar, 'ArrowRight');
  press(bar, 'Enter');
  press(bar, 'Enter', { repeat: true });
  assert.deepEqual([target.hasAttribute('hidden'), target.hasAttribute('data-vera-collapsed')], [true, true]);
  assert.deepEqual([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemin'), bar.getAttribute('aria-valuetext')], ['0', '0', 'Collapsed']);
  press(bar, 'ArrowRight');
  press(bar, 'Enter');
  assert.deepEqual([target.hasAttribute('hidden'), target.hasAttribute('data-vera-collapsed'), target.style.flex], [false, false, '0 0 210px']);
  assert.deepEqual(heard, [[210, false, 'keyboard'], [0, true, 'keyboard'], [210, false, 'keyboard']]);
});

test('find-in-page opens a collapsed one and leaves `hidden` to the engine; its bar says so a task later; another element\'s beforematch is the page\'s', async () => {
  const { target, bar, heard } = mount();
  press(bar, 'Enter');
  target.dispatchEvent(new dom.window.Event('beforematch', { bubbles: true }));
  assert.deepEqual([target.hasAttribute('hidden'), target.hasAttribute('data-vera-collapsed'), heard.length], [true, false, 1]);
  target.removeAttribute('hidden');
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(heard.at(-1), [200, false, 'find']);
  target.dispatchEvent(new dom.window.Event('beforematch', { bubbles: true }));
  assert.equal(heard.length, 2);
});

test('a double click gives the size back to the page\'s CSS, and opens a collapsed one', () => {
  const { target, bar, heard } = mount();
  const twice = () => bar.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  twice();
  assert.deepEqual(heard, [], 'nothing to give back');
  press(bar, 'ArrowRight');
  assert.equal(hasFlex(target), true, 'CONTROL: there is something to give back');
  twice();
  assert.deepEqual([hasFlex(target), heard.at(-1)], [false, [200, false, 'pointer']]);
  press(bar, 'Enter');
  twice();
  assert.deepEqual([target.hasAttribute('hidden'), heard.at(-1)], [false, [200, false, 'pointer']]);
});

test('a step that moved nothing puts back the page\'s own longhand, with its priority; an aria-controls that names nothing resizes nothing', () => {
  const { target, bar, heard } = mount({ style: 'max-width:200px;flex-basis:200px!important' });
  press(bar, 'ArrowRight');
  assert.deepEqual([target.style.flexBasis, target.style.getPropertyPriority('flex-basis'), target.style.flexGrow], ['200px', 'important', '']);
  bar.setAttribute('aria-controls', 'nobody');
  assert.equal(press(bar, 'ArrowLeft'), false);
  assert.deepEqual(heard, []);
});

test('a horizontal line changes the height; focus has the bar say what is so', () => {
  const { target, bar } = mount({ style: 'min-height:20px' });
  bar.setAttribute('aria-orientation', 'horizontal');
  bar.focus();
  assert.deepEqual([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemin')], ['40', '20']);
  target.getBoundingClientRect = () => rect(0, 200, 0, parseFloat(target.style.height) || 40);
  press(bar, 'ArrowDown');
  assert.equal(target.style.height, '50px', 'across the flex row, so the height and not the flex');
});

test('the author\'s words, with the count in them', () => {
  const { bar } = mount({ bar: 'data-vera-value-text="{count} Pixel breit" data-vera-collapsed-text="Zu"' });
  press(bar, 'ArrowRight');
  assert.equal(bar.getAttribute('aria-valuetext'), '210 Pixel breit');
  press(bar, 'Enter');
  assert.equal(bar.getAttribute('aria-valuetext'), 'Zu');
});

test('a disabled bar, a chord, a canceled key and a key on what the page put in the bar do nothing', () => {
  const { target, bar, heard } = mount({ bar: 'aria-disabled="true"' });
  press(bar, 'ArrowRight');
  bar.removeAttribute('aria-disabled');
  press(bar, 'ArrowRight', { ctrlKey: true });
  const refuse = (event) => event.preventDefault();
  bar.addEventListener('keydown', refuse);
  press(bar, 'ArrowRight');
  bar.removeEventListener('keydown', refuse);
  bar.innerHTML = '<span></span>';
  press(bar.firstChild, 'ArrowRight');
  assert.deepEqual([heard, target.style.flex], [[], '']);
  press(bar, 'ArrowRight');
  assert.equal(heard.length, 1, 'CONTROL: the same key on the bar itself');
});

test('data-vera-step-sizes, on the bar or around it, is what the arrows move by, read at each key; one that is not two whole numbers is 10 and 50, and named once', () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  const moved = (bar, heard, shiftKey) => {
    press(bar, 'ArrowRight', { shiftKey });
    return heard.at(-1)[0];
  };
  try {
    const { bar, heard, target } = mount({ bar: 'data-vera-step-sizes="16 64"' });
    assert.deepEqual([moved(bar, heard, false), moved(bar, heard, true)], [216, 280]);
    press(bar, 'ArrowLeft', { shiftKey: true });
    assert.equal(target.style.flex, '0 0 216px');
    bar.removeAttribute('data-vera-step-sizes');
    doc.body.setAttribute('data-vera-step-sizes', ' 2  30 ');
    assert.deepEqual([moved(bar, heard, false), moved(bar, heard, true)], [218, 248], 'around it, and changed since');
    doc.body.removeAttribute('data-vera-step-sizes');
    assert.equal(moved(bar, heard, false), 258, 'CONTROL: taken off');
    assert.deepEqual(said, []);
    for (const wrong of ['', '16', '16,64', '0 50', '16 64 80', '-5 10', '1.5 2']) {
      const one = mount({ bar: `data-vera-step-sizes="${wrong}"` });
      assert.deepEqual([moved(one.bar, one.heard, false), moved(one.bar, one.heard, true)], [210, 260], wrong);
      const count = said.splice(0);
      if (process.env.VERA_DIST === 'production') assert.deepEqual(count, []);
      else assert.deepEqual([count.length, count[0].includes('resizer-steps')], [1, true], wrong);
    }
  } finally {
    console.warn = warn;
    doc.body.removeAttribute('data-vera-step-sizes');
  }
});

test('in a list of steps, which has the mark data-vera-steps, a bar keeps 10 and 50; the sizes written in that name before are still read, and named once in development', () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  const moves = ({ bar, heard }) => [false, true].map((shiftKey) => (press(bar, 'ArrowRight', { shiftKey }), heard.at(-1)[0]));
  try {
    doc.body.setAttribute('data-vera-steps', '');
    assert.deepEqual(moves(mount()), [210, 260]);
    assert.deepEqual(said, [], 'the list is no mistake');
    doc.body.setAttribute('data-vera-steps', '16 64');
    assert.deepEqual(moves(mount()), [216, 280]);
    assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), process.env.VERA_DIST === 'production' ? [] : ['resizer-steps-renamed']);
    assert.deepEqual(moves(mount({ bar: 'data-vera-step-sizes="2 30"' })), [202, 232], 'the new name is asked first');
  } finally {
    console.warn = warn;
    doc.body.removeAttribute('data-vera-steps');
  }
});

test('a page keeps Enter for itself: canceled on the bar, or in capture on the document', () => {
  for (const [name, on, capture] of [['the bar', (bar) => bar, false], ['the document', () => doc, true]]) {
    const { target, bar, heard } = mount();
    const refuse = (event) => event.key === 'Enter' && event.preventDefault();
    on(bar).addEventListener('keydown', refuse, capture);
    press(bar, 'Enter');
    assert.deepEqual([heard, target.hasAttribute('hidden')], [[], false], name);
    press(bar, 'ArrowRight');
    assert.equal(heard.length, 1, `${name}: the other keys are the bar's`);
    on(bar).removeEventListener('keydown', refuse, capture);
    press(bar, 'Enter');
    assert.equal(target.hasAttribute('hidden'), true, `CONTROL: ${name}, with nobody canceling`);
  }
});

test('development says what a bar lacks, once; production says nothing', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    doc.body.innerHTML = '<div data-vera-resizer tabindex="0"></div>';
    const bar = doc.body.firstChild;
    bar.focus();
    bar.blur();
    bar.focus();
  } finally {
    console.warn = warn;
  }
  const codes = ['resizer-no-target', 'resizer-not-separator'].filter((code) => said.some((line) => line.includes(code)));
  if (process.env.VERA_DIST === 'production') assert.deepEqual(said, []);
  else assert.deepEqual([codes.length, said.length], [2, 2]);
});

test('two bars with no id are each warned about, named by their element (CONTROL: one bar once)', () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    /** Each first in its parent: no element before it, so no target. */
    doc.body.innerHTML = '<p><b data-vera-resizer role="separator" aria-orientation="vertical" tabindex="0"></b></p><p><i data-vera-resizer role="separator" aria-orientation="vertical" tabindex="0"></i></p>';
    const [first, second] = doc.body.querySelectorAll('[data-vera-resizer]');
    first.focus();
    first.blur();
    first.focus();
    assert.equal(said.length, process.env.VERA_DIST === 'production' ? 0 : 1, 'CONTROL: one bar, once');
    second.focus();
  } finally {
    console.warn = warn;
  }
  assert.equal(said.length, process.env.VERA_DIST === 'production' ? 0 : 2);
  if (process.env.VERA_DIST !== 'production') assert.deepEqual([said[0].includes('<b>'), said[1].includes('<i>')], [true, true], said.join(' | '));
});
