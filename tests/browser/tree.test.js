/**
 * **<vera-tree> in real engines**: the tab stop and the keys a user presses, right to left, find-in-page opening a
 * collapsed branch (where the engine has `hidden="until-found"`), a pointer on a label, focus kept when the focused item
 * is removed, a lazy branch's focus handoff, and one tab stop however many label links the tree holds (the reason a
 * label link is tabindex=-1). jsdom has no real focus, `:dir()`, `beforematch` or layout, so these are the engines' rows.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { rulesOf } from './rules.js';
import { until } from './until.js';
import { ENGINE, ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const FILES =
  '<ul>' +
  '<li id="src"><span>src</span><ul>' +
  '<li id="index"><a href="#index">index.ts</a></li>' +
  '<li id="components" aria-expanded="false"><span>components</span><ul><li id="needle"><span>needle-tree.ts</span></li></ul></li>' +
  '</ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '</ul>';
const UNTIL_FOUND = 'onbeforematch' in HTMLElement.prototype;

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (inner = FILES, attributes = 'aria-label="Files"') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><vera-tree ${attributes}>${inner}</vera-tree><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  return holder.querySelector('vera-tree');
};
const focusedId = () => document.activeElement?.id || document.activeElement?.className;
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};

it('one tab stop: Tab from before the tree lands on its first item, a second Tab leaves it, past every label link (CONTROL: the same markup unwired takes a press per link)', async function () {
  const links = '<ul><li id="l1"><a href="#1">one</a></li><li><a href="#2">two</a></li><li><a href="#3">three</a></li></ul>';
  const el = await mount(links);
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: the first item`).to.equal('l1');
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: out of the tree in two presses`).to.equal('after');
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><x-tree-unwired>${links}</x-tree-unwired><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  holder.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  /** WebKit on macOS leaves links out of Tab by default (a system setting), so there the control can say nothing and the wired check stands alone. */
  if (document.activeElement?.localName !== 'a') return;
  for (let press = 1; press < 4; press++) await sendKeys({ press: 'Tab' });
  expect(focusedId(), 'CONTROL: unwired, three links and the button take four presses').to.equal('after');
});

it('keys: Down, Right into a closed branch opens it, Right again enters, Left goes to the parent, End and Home', async () => {
  const el = await mount();
  el.querySelector('#src').focus();
  await sendKeys({ press: 'ArrowDown' });
  await sendKeys({ press: 'ArrowDown' });
  expect(focusedId(), `${ON}: down to the closed branch`).to.equal('components');
  await sendKeys({ press: 'ArrowRight' });
  expect(el.querySelector('#components').getAttribute('aria-expanded')).to.equal('true');
  expect(el.querySelector('#needle').checkVisibility(), `${ON}: its items show`).to.equal(true);
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId()).to.equal('needle');
  await sendKeys({ press: 'ArrowLeft' });
  expect(focusedId(), `${ON}: Left on a leaf goes to the parent`).to.equal('components');
  await sendKeys({ press: 'End' });
  expect(focusedId()).to.equal('readme');
  await sendKeys({ press: 'Home' });
  expect(focusedId()).to.equal('src');
});

it('right to left: Left opens and Right goes to the parent (CONTROL: the same tree left to right does the opposite)', async () => {
  const el = await mount(FILES, 'aria-label="Files" dir="rtl"');
  el.querySelector('#components').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(el.querySelector('#components').getAttribute('aria-expanded'), `${ON}: Left opened in rtl`).to.equal('true');
  await sendKeys({ press: 'ArrowRight' });
  expect(el.querySelector('#components').getAttribute('aria-expanded'), `${ON}: Right closed in rtl`).to.equal('false');
  const ltr = await mount();
  ltr.querySelector('#components').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(ltr.querySelector('#components').getAttribute('aria-expanded'), 'CONTROL: Left did not open in ltr').to.equal('false');
});

it('Enter on a link item follows the link', async () => {
  const el = await mount();
  el.querySelector('#index').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => location.hash === '#index', `${ON}: the link was followed`, 2000);
  history.replaceState(null, '', location.pathname + location.search);
});

it('a pointer on a branch label toggles it and focuses the item', async () => {
  const el = await mount();
  await sendMouse({ type: 'click', position: center(el.querySelector('#components > span')) });
  expect(el.querySelector('#components').getAttribute('aria-expanded')).to.equal('true');
  expect(focusedId()).to.equal('components');
});

it('find-in-page opens a collapsed branch where the engine has until-found (CONTROL: closed before)', async function () {
  if (!UNTIL_FOUND) this.skip();
  const el = await mount();
  const group = el.querySelector('#components > ul');
  expect(group.getAttribute('hidden'), 'CONTROL: until-found').to.equal('until-found');
  group.dispatchEvent(new Event('beforematch', { bubbles: true }));
  group.removeAttribute('hidden');
  await frame();
  expect(el.querySelector('#components').getAttribute('aria-expanded'), `${ON}: the branch says it is open`).to.equal('true');
});

it('removing the focused item hands focus to its next sibling; removing another item does not move focus', async () => {
  const el = await mount();
  el.querySelector('#index').focus();
  el.querySelector('#readme').remove();
  await frame();
  expect(focusedId(), `${ON}: another item's removal leaves focus`).to.equal('index');
  el.querySelector('#index').remove();
  await until(() => focusedId() === 'components', () => `${ON}: the next sibling took focus (now ${focusedId()})`, 2000);
});

it('a lazy branch: Right fires treeload, the item is busy, the items arrive and the first takes focus', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  /**
   * The items arrive when the row says, after it has read the busy mark: a page filling on a timer raced the runner's
   * key round trip, and under load (the gate, Firefox) the items were in and the mark cleared before the read.
   */
  let asked = null;
  el.addEventListener('treeload', (event) => {
    asked = event.detail.item;
  });
  el.querySelector('#lazy').focus();
  await sendKeys({ press: 'ArrowRight' });
  await until(() => asked !== null, `${ON}: treeload fired`, 2000);
  expect(el.querySelector('#lazy').getAttribute('aria-busy'), `${ON}: busy while it waits`).to.equal('true');
  asked.querySelector(':scope > ul').innerHTML = '<li id="first"><span>a</span></li><li><span>b</span></li>';
  await until(() => focusedId() === 'first', () => `${ON}: the first new item took focus (now ${focusedId()})`, 2000);
  expect(el.querySelector('#lazy').hasAttribute('aria-busy')).to.equal(false);
});


/**
 * **The chevron is a shape, not a character**: a branch's label draws the text color clipped to a triangle, turned
 * 90 degrees while open, and a leaf keeps the same room with nothing drawn. As a character (U+25B8) in `content`, Firefox
 * paid a font fallback per chevron (150 cost about 86 ms on first render), so `content` stays empty. In forced colors,
 * where the engine overrides backgrounds, the chevron opts out and keeps the label's forced text color; WebKit has no
 * forced-colors mode, so there the sheet's rule is read.
 */
it('a branch draws its chevron as a shape in the label\'s color, turned while open; a leaf keeps the room and draws nothing', async function () {
  const el = await mount();
  const before = (id) => getComputedStyle(el.querySelector(`#${id} > span`), '::before');
  const color = (id) => getComputedStyle(el.querySelector(`#${id} > span`)).color;
  const open = before('src');
  expect(open.content, `${ON}: no character in content`).to.equal('""');
  expect(open.clipPath, `${ON}: the open chevron is clipped to a triangle`).to.match(/^polygon\(/);
  expect(open.backgroundColor, `${ON}: drawn in the label's color`).to.equal(color('src'));
  expect(open.rotate, `${ON}: turned while open`).to.equal('90deg');
  expect(before('components').rotate, `${ON}: a closed branch is not turned`).to.equal('none');
  expect(before('components').clipPath).to.match(/^polygon\(/);
  const leaf = before('readme');
  expect(leaf.clipPath, `${ON}: a leaf draws nothing`).to.equal('none');
  expect(parseFloat(leaf.width), `${ON}: a leaf keeps the chevron's room`).to.equal(parseFloat(open.width));
  expect(parseFloat(open.width), `CONTROL on ${ON}: the room is not empty`).to.be.greaterThan(0);
  if (ENGINE?.name !== 'WebKit') {
    await emulateMedia({ forcedColors: 'active' });
    try {
      expect(matchMedia('(forced-colors: active)').matches, `CONTROL on ${ON}: forced colors are emulated`).to.equal(true);
      const forced = before('src');
      expect(forced.forcedColorAdjust, `${ON}: the chevron opts out of forcing`).to.equal('none');
      expect(forced.backgroundColor, `${ON}: in forced colors it keeps the label's forced color`).to.equal(color('src'));
      const chooses = await mount('<ul><li aria-selected="true"><span>one</span></li><li><span>two</span></li></ul>', 'aria-label="Chosen" selection="single"');
      const label = (selected) => chooses.querySelector(`[role="treeitem"][aria-selected="${selected}"] > [data-vera-part="label"]`);
      expect([label(true), label(false)].map((node) => getComputedStyle(node).forcedColorAdjust), `${ON}: no plate behind the selected label, and CONTROL`).to.deep.equal(['none', 'auto']);
    } finally {
      await emulateMedia({ forcedColors: 'none' });
    }
  } else {
    /** The branch holds the chevron's rule; WebKit 27 drops `forced-color-adjust` as unknown, so the declaration is asked for only where the engine parses it. */
    const rule = document.adoptedStyleSheets.flatMap(rulesOf).find((r) => r.conditionText?.includes('forced-colors'));
    expect(rule?.cssText ?? '', `${ON}: the forced-colors branch holds the chevron's rule`).to.include('[aria-expanded] > [data-vera-part="label"]::before');
    if (CSS.supports('forced-color-adjust', 'none')) expect(rule.cssText).to.include('forced-color-adjust: none');
  }
});
