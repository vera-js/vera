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

/**
 * A drag with the frames in hand: `frame()` runs what waits for one, `waiting` says how many do. jsdom has no pointer capture and no
 * `pointerId`. `log` has both events in order, and each dispatch of the view's own, heard or not.
 */
const hand = (t) => {
  const { window } = dom;
  const own = [window.requestAnimationFrame, window.cancelAnimationFrame];
  const { hasPointerCapture } = window.Element.prototype;
  const asked = new Map();
  let id = 0;
  window.requestAnimationFrame = (run) => {
    asked.set(++id, run);
    return id;
  };
  window.cancelAnimationFrame = (which) => asked.delete(which);
  window.Element.prototype.hasPointerCapture = () => false;
  t.after(() => {
    [window.requestAnimationFrame, window.cancelAnimationFrame] = own;
    window.Element.prototype.hasPointerCapture = hasPointerCapture;
  });
  const sent = [];
  const { dispatchEvent } = host;
  host.dispatchEvent = (event) => {
    sent.push(event.type);
    return dispatchEvent.call(host, event);
  };
  const log = [];
  const hear = () => {
    for (const type of ['splitviewresizing', 'splitviewresize']) host.addEventListener(type, ({ detail }) => log.push([type, detail]));
  };
  const [bar] = bars();
  const send = (type, clientX = 0) => {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX });
    bar.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true }));
  };
  const frame = () => {
    const runs = [...asked.values()];
    asked.clear();
    for (const run of runs) run(0);
  };
  return { bar, send, frame, hear, log, sent, waiting: () => asked.size, names: () => log.map(([type]) => type), sizes: () => log.map(([, { sizes }]) => sizes) };
};
const said = ({ sizes, collapsed, pane, reason }) => [sizes, collapsed, panes().indexOf(pane), reason];

test('a drag tells its sizes once a frame, the newest, and the end event has the same detail and comes last', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, hear, log, waiting, names, sizes } = hand(t);
  hear();
  send('pointerdown');
  for (const x of [10, 20, 30]) send('pointermove', x);
  assert.deepEqual([names(), waiting()], [[], 1], 'three moves ask for one frame');
  frame();
  assert.deepEqual([sizes(), host.getAttribute('sizes')], [['270px 1fr'], '240px 1fr'], 'the newest, and the attribute is not written yet');
  send('pointermove', 40);
  frame();
  send('pointerup', 40);
  assert.deepEqual(names(), ['splitviewresizing', 'splitviewresizing', 'splitviewresize']);
  assert.deepEqual(said(log[1][1]), ['280px 1fr', [false, false], 0, 'pointer']);
  assert.deepEqual(said(log[2][1]), said(log[1][1]), 'the same detail');
});

test('a move that changes nothing tells nothing: none from the press, and none past a bound', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, hear, sizes } = hand(t);
  hear();
  send('pointerdown');
  send('pointermove', 0);
  frame();
  assert.deepEqual(sizes(), []);
  for (const x of [-200, -250, -300]) {
    send('pointermove', x);
    frame();
  }
  assert.deepEqual(sizes(), ['100px 1fr'], 'once at the minimum');
  send('pointermove', -100);
  frame();
  assert.deepEqual(sizes(), ['100px 1fr', '140px 1fr'], 'CONTROL: away from it');
});

test('a release before the frame leaves none waiting: the end event alone has the last sizes', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, hear, waiting, names, sizes } = hand(t);
  hear();
  send('pointerdown');
  send('pointermove', 20);
  frame();
  send('pointermove', 30);
  assert.equal(waiting(), 1, 'CONTROL: one waits');
  send('pointerup', 30);
  assert.equal(waiting(), 0);
  frame();
  assert.deepEqual([names(), sizes()], [['splitviewresizing', 'splitviewresize'], ['260px 1fr', '270px 1fr']]);
});

test('put back by Escape, by a lost pointer or by hand, the page hears of the sizes it went back to, and of nothing if it heard none', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { bar, send, frame, hear, log, waiting, names, sizes } = hand(t);
  hear();
  const ways = { Escape: () => press(bar, 'Escape'), pointercancel: () => send('pointercancel'), 'by hand': () => (send('pointermove', 0), send('pointerup')) };
  for (const [way, back] of Object.entries(ways)) {
    send('pointerdown');
    send('pointermove', 20);
    back();
    assert.deepEqual([names(), waiting()], [[], 0], `${way}: before the first frame`);
    send('pointerdown');
    send('pointermove', 20);
    frame();
    send('pointermove', 30);
    back();
    assert.deepEqual([names(), sizes(), waiting()], [['splitviewresizing', 'splitviewresizing'], ['260px 1fr', '240px 1fr'], 0], way);
    assert.equal(tracks(), '0 1 240px | 1 1 0%', way);
    log.length = 0;
  }
});

test('a capture lost during a drag ends it where it is: the end event, and no frame left', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, hear, waiting, names, sizes } = hand(t);
  hear();
  send('pointerdown');
  send('pointermove', 30);
  assert.equal(waiting(), 1, 'CONTROL: one waits');
  send('lostpointercapture', 30);
  assert.deepEqual([names(), sizes(), waiting()], [['splitviewresize'], ['270px 1fr'], 0]);
});

test('a pane collapsed in a drag is told as collapsed, with the sizes the end event has', async (t) => {
  await mount('<nav style="min-width:100px" data-vera-collapsible>a</nav><main>b</main>', 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, hear, log } = hand(t);
  hear();
  send('pointerdown');
  send('pointermove', -200);
  frame();
  assert.deepEqual(said(log[0][1]), ['240px 1fr', [true, false], 0, 'pointer']);
  assert.equal(panes()[0].hasAttribute('data-vera-collapsed'), false, 'not written before the end');
  send('pointerup', -200);
  assert.deepEqual([log.length, said(log[1][1])], [2, said(log[0][1])]);
});

test('with nobody listening a drag asks for one frame and sends one event in it, however many moves', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, sent, waiting } = hand(t);
  send('pointerdown');
  for (let i = 1; i <= 5; i++) {
    for (let j = 1; j <= 4; j++) send('pointermove', i * 10 + j);
    assert.equal(waiting(), 1, `frame ${i}`);
    frame();
    assert.deepEqual([sent.length, waiting()], [i, 0], `frame ${i}`);
  }
  send('pointerup', 54);
  assert.deepEqual(sent, [...Array(5).fill('splitviewresizing'), 'splitviewresize']);
});

test('taken out in a drag the view leaves no frame and sends nothing', async (t) => {
  await mount('<nav>a</nav><main>b</main>', 'sizes="240px 1fr"');
  size(240, 300);
  const { send, waiting, sent } = hand(t);
  send('pointerdown');
  send('pointermove', 20);
  assert.equal(waiting(), 1, 'CONTROL: one waits');
  host.remove();
  assert.deepEqual([waiting(), sent], [0, []]);
});

test('a listener that takes the view out ends the drag with it, and nothing of ours stays', async (t) => {
  await mount('<nav>a</nav><main>b</main>', 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, waiting, sent } = hand(t);
  host.addEventListener('splitviewresizing', () => host.remove(), { once: true });
  send('pointerdown');
  send('pointermove', 20);
  frame();
  send('pointermove', 40);
  send('pointerup', 40);
  await settle();
  assert.deepEqual([sent, waiting(), host.innerHTML], [['splitviewresizing'], 0, '<nav>a</nav><main>b</main>']);
});

test('taken out at the end event after the page changed a pane in the drag, the view is not served again', async (t) => {
  await mount('<nav>a</nav><main>b</main>', 'sizes="240px 1fr"');
  size(240, 300);
  const { send, sent } = hand(t);
  host.addEventListener('splitviewresize', () => host.remove());
  send('pointerdown');
  send('pointermove', 20);
  host.lastElementChild.setAttribute('data-vera-collapsible', '');
  await settle();
  send('pointerup', 20);
  await settle();
  assert.deepEqual([sent, bars().length, panes().length], [['splitviewresize'], 0, 0]);
});

test('a listener that writes the sizes does not lose the end event', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { send, frame, hear, names, sizes } = hand(t);
  hear();
  host.addEventListener('splitviewresizing', ({ detail }) => host.setAttribute('sizes', detail.sizes));
  send('pointerdown');
  send('pointermove', 30);
  frame();
  await settle();
  assert.equal(host.getAttribute('sizes'), '270px 1fr', 'CONTROL: written during the drag');
  send('pointerup', 30);
  await settle();
  assert.deepEqual([names(), sizes(), tracks()], [['splitviewresizing', 'splitviewresize'], ['270px 1fr', '270px 1fr'], '0 1 270px | 1 1 0%']);
});

test('a listener that replaces the panes ends the drag, and the new ones are served at once', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { bar, send, frame, waiting } = hand(t);
  host.addEventListener('splitviewresizing', () => host.replaceChildren(doc.createElement('section'), doc.createElement('article')), { once: true });
  send('pointerdown');
  send('pointermove', 30);
  frame();
  await settle();
  assert.deepEqual([bars().length, bars()[0] === bar, panes().map((pane) => pane.localName)], [1, false, ['section', 'article']]);
  assert.equal(tracks(), '0 1 240px | 1 1 0%');
  send('pointermove', 60);
  assert.equal(waiting(), 0, 'the old bar is no bar');
});

test('a key tells the end event alone', async (t) => {
  await mount(TWO, 'sizes="240px 1fr"');
  size(240, 300);
  const { bar, frame, hear, waiting, names } = hand(t);
  hear();
  press(bar, 'ArrowRight');
  assert.equal(waiting(), 0);
  frame();
  assert.deepEqual(names(), ['splitviewresize']);
});

test('panes that come later: their dividers have values too, as those drawn with the view', async () => {
  const values = () => bars().map((bar) => ['aria-valuenow', 'aria-valuemin', 'aria-valuemax'].map((name) => bar.getAttribute(name)));
  await mount(THREE);
  const drawn = values();
  assert.ok(drawn.length === 2 && drawn.flat().every((value) => value !== null), 'CONTROL: drawn with it they have');
  await mount('');
  await settle();
  assert.equal(bars().length, 0, 'CONTROL: none yet');
  for (const markup of THREE.match(/<(\w+)[^]*?<\/\1>/g)) {
    host.insertAdjacentHTML('beforeend', markup);
    await settle();
    await settle();
  }
  assert.deepEqual(values(), drawn);
});
