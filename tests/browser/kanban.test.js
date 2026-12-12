/**
 * **<vera-kanban> in the three engines: what jsdom cannot answer.** A real mouse drag from one column to another and into
 * an empty one, a column that takes nothing, real keys across, the board scrolling under a held card and not snapping, a
 * list in a shadow root with its scroller outside, the author's "no cards" row, and axe-core with its control. A real
 * finger is not here: `sendMouse` has none, so touch is read from the computed `touch-action` alone.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/kanban';
import '@vera-components/sortable-list';
import { ON } from './engine.js';
import { mouseIn } from './mouse-in.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const card = (name) => `<li><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`;
const column = (id, cards, more = '', rest = '') =>
  `<section aria-labelledby="h-${id}"><h3 id="h-${id}">${id}</h3><ul data-column="${id}" ${more}>${[...cards].map(card).join('')}${rest}</ul></section>`;

let fixture;
let root;
let host;
let heard;
const mount = async (columns, { width = '700px', shadow = false, before = '', after = '' } = {}) => {
  fixture = document.createElement('div');
  fixture.style.inlineSize = width;
  document.body.append(fixture);
  root = shadow ? fixture.attachShadow({ mode: 'open' }) : fixture;
  root.innerHTML = `${before}<vera-kanban>${columns}</vera-kanban>${after}`;
  host = root.querySelector('vera-kanban');
  heard = [];
  pointers = [];
  host.addEventListener('kanbanchange', ({ detail }) => heard.push([detail.from.list.dataset.column, detail.from.index, detail.to.list.dataset.column, detail.to.index, detail.reason].join(' ')));
  await frame();
};
afterEach(async () => {
  await resetMouse();
  fixture?.remove();
  window.scrollTo(0, 0);
});
const list = (id) => root.querySelector(`[data-column="${id}"]`);
const handle = (name) => root.querySelector(`[aria-label="Move ${name}"]`);
const cardOf = (name) => handle(name).closest('li');
const board = () => [...root.querySelectorAll('[data-column]')].map((each) => [...each.querySelectorAll(':scope > li:not([data-vera-part="empty"])')].map((li) => li.textContent.trim()).join(' ')).join('|');
const middle = (node, by = 0) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2 + by)];
};
/** Each mouse step must reach the page exactly once (mouse-in.js): a step lost under load fails as that, with the page's log. */
const step = async (what) => {
  const { seen, others, sent } = await mouseIn(document, what);
  expect(seen, `${ON}: the ${what.type}${what.position ? ` to ${what.position}` : ''} reached the page ${seen} times (other pointer events ${others}, sent ${sent}); heard ${pointers.join(' ')}`).to.equal(1);
};
const move = (position) => step({ type: 'move', position });
const grab = async (name) => {
  await move(middle(handle(name)));
  await step({ type: 'down' });
};
/** In two steps: the first starts the drag. */
const dragTo = async ([x, y]) => {
  await move([x - 8, y]);
  await frame();
  await move([x, y]);
  await frame();
};
const release = async () => {
  await step({ type: 'up' });
  await frame();
};
/**
 * The pointer events the page heard since `mount`, each with its buttons and where it landed, for a message that says
 * which step of a drag went missing.
 */
let pointers = [];
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(type, (event) => pointers.push(`${type.replace('pointer', '')}:${event.buttons}:${event.target.getAttribute?.('aria-label') ?? event.target.nodeName}@${Math.round(event.clientX)},${Math.round(event.clientY)}`), true);

describe('vera-kanban', () => {
  it('a mouse drag takes a card to another column, and the DOM changes once, at the release', async () => {
    await mount(column('a', 'AB') + column('b', 'CD'));
    await grab('A');
    const to = middle(cardOf('D'), -4);
    await dragTo(to);
    expect(host.getAttribute('data-vera-sorting'), `${ON}: the handle at ${middle(handle('A'))}, heard ${pointers.join(' ')}`).to.equal('pointer');
    expect(board(), `${ON}: CONTROL, held`).to.equal('A B|C D');
    const at = middle(handle('A'));
    expect(Math.hypot(at[0] - to[0], at[1] - to[1]) <= 2, `${ON}: the handle is under the pointer: ${at} for ${to}`).to.equal(true);
    expect(getComputedStyle(cardOf('B')).translate !== 'none', `${ON}: its own column closes`).to.equal(true);
    await release();
    expect(board(), ON).to.equal('B|C A D');
    expect(heard, ON).to.deep.equal(['a 0 b 1 pointer']);
    expect(root.querySelector('[data-column] [style]') === null, `${ON}: nothing left behind`).to.equal(true);
  });

  it('into an empty column, which has a height and shows its row only while it is empty', async () => {
    await mount(column('a', 'A') + column('b', '', '', '<li data-vera-part="empty">None</li>'));
    const none = list('b').firstElementChild;
    expect(none.getBoundingClientRect().height > 0, `${ON}: CONTROL, shown`).to.equal(true);
    expect(list('b').getBoundingClientRect().height >= 24, ON).to.equal(true);
    await grab('A');
    await dragTo(middle(list('b')));
    await release();
    expect(board(), ON).to.equal('|A');
    expect(none.getBoundingClientRect().height, `${ON}: hidden`).to.equal(0);
    expect(list('a').getBoundingClientRect().height >= 24, `${ON}: the one it left still has a height`).to.equal(true);
  });

  it('over a column that takes nothing no place opens, and the card goes back (CONTROL: open, it takes it)', async () => {
    await mount(column('a', 'A') + column('b', 'BC', 'data-closed'));
    for (const closed of [true, false]) {
      list('b').toggleAttribute('data-closed', closed);
      await grab('A');
      /** A little above its middle: at the middle itself the rounding of a pixel decides. */
      await dragTo(middle(cardOf('C'), -4));
      expect(getComputedStyle(cardOf('C')).translate === 'none', `${ON}: closed ${closed}`).to.equal(closed);
      await release();
      expect(board() === 'A|B C', `${ON}: closed ${closed}: ${board()}`).to.equal(closed);
      /** The card glides back: grabbed on its way, the press would miss its handle. */
      await Promise.all(cardOf('A').getAnimations().map((each) => each.finished.catch(() => {})));
      for (let was = NaN, now = middle(handle('A'))[1]; was !== now; ) {
        was = now;
        await frame();
        await frame();
        now = middle(handle('A'))[1];
      }
    }
  });

  it('real keys across the columns and back, and focus stays on the handle', async () => {
    await mount(column('a', 'AB') + column('b', 'C') + column('c', ''));
    handle('B').focus();
    for (const press of ['Space', 'ArrowRight']) await sendKeys({ press });
    await frame();
    const box = cardOf('B').getBoundingClientRect();
    const there = list('b').getBoundingClientRect();
    expect(box.left >= there.left - 1 && box.right <= there.right + 8, `${ON}: it is seen in the column`).to.equal(true);
    await sendKeys({ press: 'Space' });
    await frame();
    expect(board(), ON).to.equal('A|C B|');
    expect(document.activeElement === handle('B'), ON).to.equal(true);
  });

  it('a card held near the edge scrolls the board sideways, with no snapping, and stays under the pointer', async function () {
    this.timeout(20000);
    await mount(column('a', 'A') + column('b', 'B') + column('c', 'C'), { width: '400px' });
    expect(host.scrollWidth > host.clientWidth + 100, `${ON}: CONTROL, there is more to the side`).to.equal(true);
    await grab('A');
    const box = host.getBoundingClientRect();
    /** Below the middle of the card it ends beside, so it goes after it. */
    const to = [Math.round(box.right - 6), middle(handle('A'), 8)[1]];
    await dragTo(to);
    expect(getComputedStyle(host).scrollSnapType, ON).to.equal('none');
    for (let i = 0; i < 240 && host.scrollLeft + host.clientWidth < host.scrollWidth - 1; i++) await frame();
    expect(host.scrollLeft > 100, `${ON}: ${host.scrollLeft}`).to.equal(true);
    await frame();
    const at = middle(handle('A'));
    expect(Math.abs(at[0] - to[0]) <= 2, `${ON}: ${at} for ${to}`).to.equal(true);
    await release();
    expect(board(), ON).to.equal('|B|C A');
  });

  it('a board in a shadow root whose scroller is the page: the held card is under the pointer in each frame that scrolls', async () => {
    await mount(column('a', 'AB') + column('b', [...'CDEFGHIJKLMNOPQRSTUVWXYZ'].join('')), { shadow: true, after: '<div style="block-size:2000px"></div>' });
    await grab('A');
    const to = [middle(list('b'))[0], document.documentElement.clientHeight - 6];
    await dragTo(to);
    const before = window.scrollY;
    let worst = 0;
    let scrolled = 0;
    for (let i = 0; i < 20; i++) {
      const was = window.scrollY;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (window.scrollY !== was) scrolled++;
      worst = Math.max(worst, Math.abs(middle(handle('A'))[1] - to[1]));
    }
    expect(scrolled > 3 && window.scrollY > before, `${ON}: CONTROL, it scrolled in ${scrolled} frames`).to.equal(true);
    /** A frame's own step is larger than this at full speed. */
    expect(worst <= 3, `${ON}: ${worst}px off`).to.equal(true);
    await release();
  });

  it('a sortable list in a card is its own: a drag there moves its row, and not the card (CONTROL: the card has a handle too)', async () => {
    const inner = `<li id="card"><button type="button" data-vera-part="handle" aria-label="Move Card"></button> Card<vera-sortable-list><ul>${card('x')}${card('y')}</ul></vera-sortable-list></li>`;
    await mount(column('a', '', '', inner) + column('b', ''));
    await grab('x');
    await dragTo(middle(cardOf('y'), 8));
    const element = root.querySelector('vera-sortable-list');
    expect([host.hasAttribute('data-vera-sorting'), element.hasAttribute('data-vera-sorting')], ON).to.deep.equal([false, true]);
    await release();
    expect([...element.querySelectorAll('li')].map((li) => li.textContent.trim()).join(' '), ON).to.equal('y x');
    expect([heard.length, root.querySelector('#card').parentElement === list('a')], ON).to.deep.equal([0, true]);
    await grab('Card');
    await dragTo(middle(list('b')));
    await release();
    expect(root.querySelector('#card').parentElement === list('b'), `${ON}: CONTROL`).to.equal(true);
  });

  it('a column that scrolls itself scrolls under a card held at its end, and stops there', async () => {
    await mount(column('a', 'A') + column('b', 'BCDEFGHIJKLM', 'style="max-block-size:160px;overflow:auto"'));
    const target = list('b');
    const height = target.scrollHeight;
    expect(height > target.clientHeight + 100, `${ON}: CONTROL, there is more`).to.equal(true);
    await grab('A');
    const box = target.getBoundingClientRect();
    await dragTo([Math.round(box.left + box.width / 2), Math.round(box.bottom - 4)]);
    let last = -1;
    for (let i = 0; i < 300 && target.scrollTop !== last; i++) {
      last = target.scrollTop;
      for (let n = 0; n < 3; n++) await frame();
    }
    expect(target.scrollTop === last && target.scrollTop > 100, `${ON}: it came to an end at ${target.scrollTop}`).to.equal(true);
    expect(target.scrollTop + target.clientHeight <= height + 80, `${ON}: a card past its content at the most`).to.equal(true);
    await release();
    expect(board(), ON).to.equal('|B C D E F G H I J K L M A');
  });

  it('a column that scrolls itself ends for a card of its own too, held past its end', async function () {
    this.timeout(30000);
    await mount(column('a', 'ABCDEFGHIJKLM', 'style="max-block-size:160px;overflow:auto"') + column('b', ''));
    const target = list('a');
    const height = target.scrollHeight;
    expect(height > target.clientHeight + 100, `${ON}: CONTROL, there is more`).to.equal(true);
    await grab('A');
    const box = target.getBoundingClientRect();
    await dragTo([Math.round(box.left + box.width / 2), Math.round(box.bottom - 4)]);
    let last = -1;
    for (let i = 0; i < 300 && target.scrollTop !== last; i++) {
      last = target.scrollTop;
      for (let n = 0; n < 3; n++) await frame();
    }
    expect(target.scrollTop === last && target.scrollTop > 100, `${ON}: it came to an end at ${target.scrollTop}`).to.equal(true);
    expect(target.scrollTop + target.clientHeight <= height + 20, `${ON}: a step past its content at the most`).to.equal(true);
    await release();
    expect(board(), ON).to.equal('B C D E F G H I J K L M A|');
  });

  it('a card higher than the room under the columns, taken by the keys to the end of the highest one: the board is not left scrolled', async () => {
    await mount(column('a', 'A') + column('b', 'BCD'));
    cardOf('A').style.blockSize = '140px';
    handle('A').focus();
    /**
     * For a miss's message: the board's scroll read right after each key (the read lays out, so it shows which key's
     * work moved it), whether the card was held then and what had the focus; and each scroll event, after which key: a
     * key's own action or a focus shows at that key, the engine's anchoring may show only later.
     */
    const focused = () => (root.activeElement ?? document.activeElement)?.getAttribute?.('data-vera-part') ?? 'none';
    const steps = [];
    const scrolls = [];
    let last = 'no key';
    const onScroll = () => scrolls.push(`${Math.round(host.scrollTop * 100) / 100} after ${last}`);
    host.addEventListener('scroll', onScroll);
    for (const press of ['Space', 'ArrowRight', 'End']) {
      last = press;
      await sendKeys({ press });
      steps.push(`${press}: ${Math.round(host.scrollTop * 100) / 100}, held ${host.hasAttribute('data-vera-sorting')}, focus on ${focused()}`);
    }
    await frame();
    host.removeEventListener('scroll', onScroll);
    expect(host.scrollTop, `${ON}: held; after each key ${steps.join('; ')}; scroll events ${scrolls.join('; ') || 'none'}`).to.equal(0);
    await sendKeys({ press: 'Space' });
    await frame();
    expect(board(), `${ON}: CONTROL`).to.equal('|B C D A');
    expect(host.scrollTop, `${ON}: dropped`).to.equal(0);
  });

  it('the same at a person\'s pace, each shift over before the next key: End leaves the board where it was', async () => {
    await mount(column('a', 'A') + column('b', 'BCD'));
    cardOf('A').style.blockSize = '140px';
    handle('A').focus();
    /** A key after the rows of the second column have stood aside for the card, as a person's next key comes. */
    const shifted = async () => {
      const moving = [...list('b').children].flatMap((each) => each.getAnimations());
      await Promise.all(moving.map((each) => each.finished.catch(() => {})));
    };
    await sendKeys({ press: 'Space' });
    await sendKeys({ press: 'ArrowRight' });
    expect(getComputedStyle(cardOf('D')).translate !== 'none', `${ON}: CONTROL, the column made room at its start`).to.equal(true);
    await shifted();
    await sendKeys({ press: 'End' });
    await shifted();
    await frame();
    expect(host.scrollTop, `${ON}: held at the end`).to.equal(0);
    await sendKeys({ press: 'Space' });
    await frame();
    expect(board(), `${ON}: CONTROL`).to.equal('|B C D A');
  });

  it('a place below the page is still brought into view when the cards there have animations of the page\'s own that never end', async () => {
    const many = 'BCDEFGHIJKLMNOPQRSTUVW';
    await mount(column('a', 'A') + column('b', many), { before: '<style>@keyframes vera-test-pulse{to{outline-color:red}}[data-column="b"] li{outline:1px solid transparent;animation:vera-test-pulse 1s infinite}</style>' });
    handle('A').focus();
    const last = () => cardOf(many.at(-1));
    expect(last().getBoundingClientRect().top > innerHeight, `${ON}: CONTROL, the column ends below the page`).to.equal(true);
    expect(last().getAnimations().length > 0, `${ON}: CONTROL, its cards run the page's animation`).to.equal(true);
    await sendKeys({ press: 'Space' });
    await sendKeys({ press: 'ArrowRight' });
    await sendKeys({ press: 'End' });
    const shifts = [...list('b').children].flatMap((each) => each.getAnimations().filter((one) => one.transitionProperty === 'translate'));
    await Promise.all(shifts.map((each) => each.finished.catch(() => {})));
    await frame();
    await frame();
    const { top, bottom } = last().getBoundingClientRect();
    expect(top < innerHeight && bottom > 0, `${ON}: its end is in view (top ${Math.round(top)}, window ${innerHeight}, scrolled ${Math.round(scrollY)})`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await frame();
  });

  it('a card held over the end of the highest column brings no bar up, and its own closed column is not dimmed', async () => {
    await mount(column('a', 'A', 'data-closed') + column('b', 'BCD'));
    const { clientWidth, clientHeight, offsetHeight } = host;
    await grab('A');
    await dragTo(middle(cardOf('D'), -4));
    expect([host.clientWidth, host.clientHeight, host.offsetHeight, host.scrollTop], ON).to.deep.equal([clientWidth, clientHeight, offsetHeight, 0]);
    expect(getComputedStyle(cardOf('D')).translate !== 'none', `${ON}: CONTROL, the last one made room`).to.equal(true);
    expect(cardOf('D').getBoundingClientRect().bottom <= host.getBoundingClientRect().bottom, `${ON}: and is seen`).to.equal(true);
    expect(getComputedStyle(list('a')).opacity, ON).to.equal('1');
    await release();
    expect(board(), ON).to.equal('|B C A D');
  });

  it('a finger on a handle does not scroll the page, and the look can be dropped', async () => {
    await mount(column('a', 'A') + column('b', ''));
    expect(getComputedStyle(handle('A')).touchAction, ON).to.equal('none');
    expect(getComputedStyle(host).display, `${ON}: CONTROL`).to.equal('flex');
    host.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(host).display, ON).to.not.equal('flex');
    expect([getComputedStyle(handle('A')).touchAction, list('b').getBoundingClientRect().height >= 24], ON).to.deep.equal(['none', true]);
  });

  it('axe finds nothing (CONTROL: a handle with no name is found)', async () => {
    await mount(column('a', 'AB') + column('b', '', '', '<li data-vera-part="empty">None</li>'));
    const violations = async () => (await window.axe.run(fixture, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map(({ id }) => id);
    expect(await violations(), ON).to.deep.equal([]);
    handle('A').removeAttribute('aria-label');
    const nameless = root.querySelector('[data-column="a"] button');
    expect(nameless.hasAttribute('aria-label'), 'CONTROL').to.equal(false);
    expect(await violations(), `${ON}: CONTROL`).to.include('button-name');
  });

  it('what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
    await mount(column('a', 'A'));
    expect(getComputedStyle(host).display, `${ON}: CONTROL`).to.not.equal('none');
    host.hidden = true;
    expect(getComputedStyle(host).display, ON).to.equal('none');
  });
});
