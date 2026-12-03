/**
 * **`<vera-split-view>` in jsdom**, which has no layout: each pane's rect is a stub. The layout's text, the bars it makes and takes away,
 * the keys, collapsing, the event, and what it gives back. Drags and real tracks are tests/browser/split-view.test.js's.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'ShadowRoot', 'DocumentFragment', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { wire, flush } = await load('core');
const { renderer } = await load('renderer');
wire([renderer]);
await load('vera-components/split-view');

const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 0));
  flush();
};
let host;
let heard;
let widths;
const mount = async (markup, attributes = '') => {
  doc.body.innerHTML = `<vera-split-view ${attributes}>${markup}</vera-split-view>`;
  host = doc.body.firstChild;
  heard = [];
  host.addEventListener('splitviewresize', ({ detail }) => heard.push(detail));
  await settle();
  widths = new Map();
  for (const node of host.children) node.getBoundingClientRect = () => ({ width: node.hasAttribute('data-vera-shut') || widths.get(node) === undefined ? 0 : widths.get(node), height: 0 });
};
const panes = () => [...host.querySelectorAll(':scope > [data-vera-pane]')];
const bars = () => [...host.querySelectorAll(':scope > [data-vera-part="divider"]')];
const size = (...all) => panes().forEach((pane, i) => widths.set(pane, all[i]));
/** Each pane's grow, shrink and basis; one the page hides has none of ours. */
const tracks = () => panes().filter(({ style }) => style.flexBasis !== '').map(({ style }) => [style.flexGrow, style.flexShrink, style.flexBasis].join(' ')).join(' | ');
const press = (bar, key, init = {}) => !bar.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
const TWO = '<nav aria-label="Files" style="min-width:100px">a</nav><main>b</main>';
const THREE = `${TWO}<aside>c</aside>`;

beforeEach(() => (doc.body.innerHTML = ''));

test('a bar stands between each two panes, named and valued; none but the panes\' own children are touched', async () => {
  await mount(THREE, 'sizes="240px 1fr 2fr"');
  assert.deepEqual([...host.children].map((node) => node.localName), ['nav', 'div', 'main', 'div', 'aside']);
  assert.equal(tracks(), '0 1 240px | 1 1 0% | 2 1 0%');
  const [first, second] = bars();
  assert.deepEqual([first.getAttribute('role'), first.getAttribute('tabindex'), first.getAttribute('aria-orientation')], ['separator', '0', 'vertical']);
  assert.equal(first.getAttribute('aria-labelledby'), host.querySelector('nav').id);
  assert.equal(second.getAttribute('aria-label'), 'Resize');
  assert.equal(first.getAttribute('aria-controls'), host.querySelector('nav').id);
});

test('sizes: with no share the last pane takes the rest; a wrong one is even shares, and development says so', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    await mount(TWO, 'sizes="240px 10rem"');
    assert.equal(tracks(), '0 1 240px | 1 1 10rem');
    assert.deepEqual(said, [], 'CONTROL: nothing to say of a good one');
    await mount(TWO, 'sizes="30% 70%"');
  } finally {
    console.warn = warn;
  }
  assert.equal(tracks(), '1 1 0% | 1 1 0%');
  assert.equal(said.filter((line) => line.includes('split-view-sizes')).length, process.env.VERA_DIST === 'production' ? 0 : 1);
});

test('an arrow is 10 pixels, with Shift 50; a length stays one, a share becomes its pixels, and one event has the new text', async () => {
  await mount(THREE, 'sizes="240px 1fr 1fr"');
  size(240, 300, 300);
  assert.equal(press(bars()[0], 'ArrowRight'), true);
  assert.equal(host.getAttribute('sizes'), '250px 0.9831fr 1.0169fr');
  assert.deepEqual([heard.length, heard[0].sizes, heard[0].reason, heard[0].pane === panes()[0]], [1, '250px 0.9831fr 1.0169fr', 'keyboard', true]);
  size(250, 290, 300);
  press(bars()[1], 'ArrowLeft', { shiftKey: true });
  assert.equal(host.getAttribute('sizes'), '250px 0.8136fr 1.1864fr');
  assert.equal(press(bars()[0], 'ArrowDown'), false, 'the other axis is the page\'s');
});

test('Home stops at the pane\'s own minimum and End at the other\'s; a step past one changes and tells nothing', async () => {
  await mount('<nav style="min-width:100px;max-width:400px">a</nav><main style="min-width:50px">b</main>');
  size(300, 300);
  press(bars()[0], 'Home');
  assert.equal(host.getAttribute('sizes'), '0.3333fr 1.6667fr');
  size(100, 500);
  press(bars()[0], 'ArrowLeft');
  assert.equal(heard.length, 1);
  press(bars()[0], 'End');
  assert.equal(host.getAttribute('sizes'), '1.3333fr 0.6667fr', 'its maximum');
});

test('right to left the arrows swap', async () => {
  await mount(TWO, 'dir="rtl"');
  size(300, 300);
  press(bars()[0], 'ArrowLeft');
  assert.equal(host.getAttribute('sizes'), '1.0333fr 0.9667fr');
});

test('a collapsed share comes back as it was, though the others moved meanwhile; shares of less than 1 fill the room', async () => {
  await mount('<nav data-vera-collapsible>a</nav><main>b</main><aside>c</aside>', 'sizes="1fr 1fr 1fr"');
  size(200, 200, 200);
  press(bars()[0], 'Enter');
  size(0, 300, 300);
  press(bars()[1], 'ArrowRight', { shiftKey: true });
  press(bars()[0], 'Enter');
  assert.equal(host.getAttribute('sizes'), '1fr 1.1667fr 0.8333fr');
  await mount('<nav data-vera-collapsible data-vera-collapsed>a</nav><main>b</main>', 'sizes=".3fr .7fr"');
  assert.equal(tracks(), '0 0 0px | 1 1 0%');
});

test('a hidden pane keeps its size and no other changes with it', async () => {
  await mount(THREE, 'sizes="240px 1fr 320px"');
  host.lastElementChild.hidden = true;
  await settle();
  assert.equal(tracks(), '0 1 240px | 1 1 0%');
  size(240, 300);
  press(bars()[0], 'ArrowRight');
  assert.deepEqual([host.getAttribute('sizes'), heard[0].collapsed.length], ['250px 1fr 320px', 3]);
  host.lastElementChild.hidden = false;
  await settle();
  assert.equal(tracks(), '0 1 250px | 1 1 0% | 0 1 320px');
});

test('two that may collapse beside one bar: the collapsed one opens first, Shift asks the one after, and the last open one stays', async () => {
  await mount('<nav data-vera-collapsible>a</nav><main data-vera-collapsible>b</main>');
  const shut = () => panes().map((pane) => pane.hasAttribute('data-vera-collapsed'));
  size(300, 300);
  press(bars()[0], 'Enter', { shiftKey: true });
  assert.deepEqual(shut(), [false, true]);
  press(bars()[0], 'Enter');
  assert.deepEqual(shut(), [false, false]);
  press(bars()[0], 'Enter');
  panes()[0].setAttribute('data-vera-collapsible', '');
  assert.deepEqual(shut(), [true, false]);
});

test('an arrow away from a collapsed pane, its neighbor at its minimum: nothing is opened, and its size is kept', async () => {
  await mount('<nav data-vera-collapsible data-vera-collapsed style="min-width:120px">a</nav><main style="min-width:300px">b</main>', 'sizes="200px 1fr"');
  size(0, 300);
  press(bars()[0], 'ArrowRight');
  assert.deepEqual([host.getAttribute('sizes'), panes()[0].hasAttribute('data-vera-collapsed'), heard.length], ['200px 1fr', true, 0]);
  size(0, 600);
  press(bars()[0], 'ArrowRight');
  assert.deepEqual([host.getAttribute('sizes'), panes()[0].hasAttribute('data-vera-collapsed')], ['120px 1fr', false], 'CONTROL: with room it opens to its minimum');
});

test('Enter collapses a collapsible pane, keeps what it comes back to, and the page may write the state itself', async () => {
  await mount('<nav data-vera-collapsible aria-label="N">a</nav><main>b</main>', 'sizes="240px 1fr"');
  const [pane] = panes();
  size(240, 300);
  press(bars()[0], 'Enter');
  press(bars()[0], 'Enter', { repeat: true });
  assert.deepEqual([pane.hasAttribute('data-vera-collapsed'), pane.getAttribute('data-vera-shut'), tracks(), host.getAttribute('sizes')], [true, 'all', '0 0 0px | 1 1 0%', '240px 1fr']);
  assert.deepEqual(heard.map((detail) => detail.collapsed), [[true, false]]);
  pane.removeAttribute('data-vera-collapsed');
  await settle();
  assert.deepEqual([tracks(), pane.hasAttribute('data-vera-shut'), pane.hasAttribute('hidden'), panes().length], ['0 1 240px | 1 1 0%', false, false, 2]);
  assert.equal(heard.length, 1, 'what the page wrote is not told to it');
  await mount('<nav data-vera-collapsible="48px" data-vera-collapsed aria-label="N">a</nav><main>b</main>');
  assert.deepEqual([tracks(), panes()[0].getAttribute('data-vera-shut')], ['0 0 48px | 1 1 0%', 'some']);
  await mount(TWO);
  assert.equal(press(bars()[0], 'Enter'), false, 'CONTROL: none may collapse, so Enter is the page\'s');
});

test('a pane that comes, goes or is hidden takes its bar with it; the author\'s own bar stays', async () => {
  await mount('<nav>a</nav><div data-vera-part="divider" aria-label="Mine"><b></b></div><main>b</main>');
  const [mine] = bars();
  assert.deepEqual([bars().length, mine.getAttribute('aria-label'), mine.hasAttribute('aria-labelledby')], [1, 'Mine', false]);
  host.append(doc.createElement('aside'));
  await settle();
  assert.equal(bars().length, 2);
  host.lastElementChild.hidden = true;
  await settle();
  assert.deepEqual([bars().length, bars()[0] === mine], [1, true]);
  host.querySelector('main').hidden = true;
  await settle();
  assert.deepEqual([bars().length, mine.hidden, tracks()], [1, true, '1 1 0%']);
  host.querySelector('main').hidden = false;
  await settle();
  assert.equal(mine.hidden, false);
});

test('disabled fixes every bar and gives them back; an aria-disabled one of the author\'s is fixed alone', async () => {
  await mount(`<nav>a</nav><div data-vera-part="divider" aria-disabled="true"></div>${THREE}`, 'disabled');
  size(100, 100, 100, 100);
  for (const bar of bars()) assert.equal(bar.hasAttribute('tabindex'), false);
  press(bars()[1], 'ArrowRight');
  assert.equal(heard.length, 0);
  host.removeAttribute('disabled');
  await settle();
  assert.deepEqual(bars().map((bar) => [bar.getAttribute('tabindex'), bar.getAttribute('aria-disabled')]), [[null, 'true'], ['0', null], ['0', null]]);
  press(bars()[0], 'ArrowRight');
  assert.equal(heard.length, 0);
  press(bars()[1], 'ArrowRight');
  assert.equal(heard.length, 1);
});

test('a chord, a canceled key and a key in a pane do nothing; a nested view\'s keys are its own', async () => {
  await mount(`<nav><input></nav><vera-split-view>${TWO}</vera-split-view>`);
  size(300, 300);
  press(bars()[0], 'ArrowRight', { altKey: true });
  const refuse = (event) => event.preventDefault();
  bars()[0].addEventListener('keydown', refuse);
  press(bars()[0], 'ArrowRight');
  bars()[0].removeEventListener('keydown', refuse);
  press(host.querySelector('input'), 'ArrowRight');
  const inner = host.querySelector('vera-split-view');
  press(inner.querySelector('[data-vera-part="divider"]'), 'ArrowRight');
  assert.equal(host.hasAttribute('sizes'), false);
  press(bars()[0], 'ArrowRight');
  assert.equal(host.getAttribute('sizes'), '1.0333fr 0.9667fr', 'CONTROL: the same key on its own bar');
});

test('taken out of the page it gives back what it wrote, and its bars go', async () => {
  await mount('<nav data-vera-collapsible data-vera-collapsed style="flex-grow: 3;">a</nav><div data-vera-part="divider"></div><main>b</main><aside>c</aside>');
  const { body } = doc;
  host.remove();
  await settle();
  /** The ids it gave the panes are given back too: the markup is the author's again. */
  assert.equal(host.innerHTML, '<nav data-vera-collapsible="" data-vera-collapsed="" style="flex-grow: 3;">a</nav><div data-vera-part="divider"></div><main>b</main><aside>c</aside>');
  assert.equal(host.children.length, 4, 'CONTROL: no bar of ours');
  body.append(host);
  await settle();
  assert.equal(bars().length, 2, 'CONTROL: and back');
});

test('a page that moves a pane\'s style at each frame does not have the panes and the bars looked for again', async () => {
  await mount('<nav>a</nav><main>b</main>', 'sizes="240px 1fr"');
  const [pane] = panes();
  let asked = 0;
  const { querySelector } = pane;
  /** A bar asks an unlabeled pane for its heading. */
  pane.querySelector = function (...args) {
    asked++;
    return querySelector.apply(this, args);
  };
  pane.style.opacity = '0.5';
  await settle();
  assert.equal(asked, 0);
  pane.setAttribute('data-vera-collapsible', '');
  await settle();
  assert.ok(asked > 0, 'CONTROL: what the view does read is a search');
});

test('a bar is named as its pane is: by the pane\'s own aria-labelledby, else by its label', async () => {
  await mount('<section aria-labelledby="h x" aria-label="No"><h2 id="h">Files</h2></section><section aria-label="Text"><h2>Other</h2></section><aside>c</aside>');
  const [first, second] = bars();
  assert.deepEqual([first.getAttribute('aria-labelledby'), first.hasAttribute('aria-label')], ['h x', false]);
  assert.equal(second.getAttribute('aria-labelledby'), panes()[1].id, 'CONTROL: a label is read where the name is sent to the pane');
  await mount('<section aria-labelledby="">a</section><main>b</main>');
  assert.deepEqual([bars()[0].hasAttribute('aria-labelledby'), bars()[0].getAttribute('aria-label')], [false, 'Resize'], 'an empty one is none');
});

test('a double click after a move in the page gives back the sizes it was served with', async () => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  press(bars()[0], 'ArrowRight');
  assert.equal(host.getAttribute('sizes'), '250px 1fr', 'CONTROL: it moved');
  const box = doc.body.appendChild(doc.createElement('div'));
  /** Out first: a move in one step does not set it up again, so it proves nothing. */
  host.remove();
  await settle();
  box.append(host);
  await settle();
  bars()[0].dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  assert.equal(host.getAttribute('sizes'), '240px 1fr');
});

test('a bar of the author\'s that is disabled later leaves the Tab order, and comes back', async () => {
  await mount('<nav>a</nav><div data-vera-part="divider"></div><main>b</main>');
  const [bar] = bars();
  assert.equal(bar.getAttribute('tabindex'), '0', 'CONTROL');
  bar.setAttribute('aria-disabled', 'true');
  await settle();
  assert.equal(bar.hasAttribute('tabindex'), false);
  bar.removeAttribute('aria-disabled');
  await settle();
  assert.equal(bar.getAttribute('tabindex'), '0');
});
