/**
 * **<vera-tabs> in real engines**: the keys a user presses, how inactive panels are hidden where find-in-page can
 * reach them, a `beforematch` choosing its tab, and the indicator landing under the selected tab. jsdom has none of
 * hidden="until-found", anchor positioning or real focus, so these are the engines' rows.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia, executeServerCommand, sendKeys as send, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tabs';
import { until } from './until.js';
import { trackKeys } from './keys.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const MARKUP =
  '<div slot="tabs"><button type="button" value="a">Alpha</button><button type="button" value="b">Beta</button><button type="button" value="c">Gamma</button></div>' +
  '<section data-value="a"><span>Panel A</span></section><section data-value="b"><span>Panel B</span></section><section data-value="c"><span>Panel C findme</span></section>';
const UNTIL_FOUND = 'onbeforematch' in HTMLElement.prototype && CSS.supports('content-visibility', 'hidden');
/** The sheet's gate for the sliding indicator: anchor positioning and anchor-scope both. */
const ANCHORED = CSS.supports('anchor-scope: --a') && CSS.supports('top: anchor(bottom)');

/** A key the runner is slow with is named as the runner's, and lands before the next row's tabs are there. */
const { sendKeys, drain } = trackKeys(send);
afterEach(drain);

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (attributes = '', markup = MARKUP) => {
  const holder = document.createElement('div');
  holder.innerHTML = `<vera-tabs ${attributes}>${markup}</vera-tabs>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  return holder.firstElementChild;
};
const tabs = (el) => [...el.querySelectorAll('[role="tab"]')];
const selected = (el) => tabs(el).find((tab) => tab.getAttribute('aria-selected') === 'true')?.value;

it('real keys: Tab reaches the selected tab, the arrows and End select, and Tab moves on into the panel', async () => {
  const el = await mount();
  const before = document.createElement('button');
  before.textContent = 'before';
  el.parentElement.prepend(before);
  before.focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === tabs(el)[0], `${ON}: Tab lands on the selected tab`).to.equal(true);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => selected(el) === 'b', 'ArrowRight selected B', 2000);
  await sendKeys({ press: 'End' });
  await until(() => selected(el) === 'c', 'End selected the last', 2000);
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === el.querySelector('[data-value="c"]'), `${ON}: Tab moves into the panel, which takes focus`).to.equal(true);
});

it('real keys: Tab stops on a panel whose only controls are disabled, by themselves or by a fieldset (CONTROL: on an enabled one it stops there)', async () => {
  for (const [inside, on] of [['<button disabled>x</button>', 'section'], ['<fieldset disabled><input></fieldset>', 'section'], ['<button>x</button>', 'section button']]) {
    const el = await mount('', `<div slot="tabs"><button type="button" value="a">A</button></div><section data-value="a">${inside}</section>`);
    await until(() => selected(el) === 'a' && el.querySelector('section').getAttribute('role') === 'tabpanel', 'the tabs are served', 2000);
    tabs(el)[0].focus();
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement === el.querySelector(on), `${ON}: ${inside}: focus is on ${document.activeElement.outerHTML.slice(0, 80)}`).to.equal(true);
  }
});

it('real keys: with value="b" served, Tab reaches B, and the next arrow goes on from it', async () => {
  const el = await mount('value="b"');
  const before = document.createElement('button');
  before.textContent = 'before';
  el.parentElement.prepend(before);
  before.focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === tabs(el)[1], `${ON}: Tab lands on the selected tab`).to.equal(true);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => selected(el) === 'c', 'ArrowRight selected C', 2000);
});

it('findable written while focus is on a tab keeps the tab stop there, so Shift+Tab leaves the tabs', async () => {
  const el = await mount('activation="manual"');
  const before = document.createElement('button');
  before.textContent = 'before';
  el.parentElement.prepend(before);
  before.focus();
  await sendKeys({ press: 'Tab' });
  await sendKeys({ press: 'ArrowRight' });
  await sendKeys({ press: 'ArrowRight' });
  const [a, , c] = tabs(el);
  expect(document.activeElement === c, `CONTROL, ${ON}: the arrows reached C`).to.equal(true);
  expect(selected(el), 'CONTROL: manual activation left A selected').to.equal('a');
  expect([a.getAttribute('tabindex'), c.getAttribute('tabindex')], 'CONTROL: the stop followed focus to C').to.deep.equal(['-1', '0']);
  el.setAttribute('findable', 'false');
  await frame();
  expect(el.querySelector('[data-value="c"]').getAttribute('hidden'), 'CONTROL: the findable change applied').to.equal('');
  expect([a.getAttribute('tabindex'), c.getAttribute('tabindex')], 'the focused tab kept the stop').to.deep.equal(['-1', '0']);
  await sendKeys({ press: 'Shift+Tab' });
  expect(document.activeElement === before, `${ON}: Shift+Tab left the tabs`).to.equal(true);
});

it('findable written while focus is on a close button inside a tab keeps the tab stop on the selected tab', async () => {
  const holder = document.createElement('div');
  holder.innerHTML =
    '<vera-tabs value="b"><div slot="tabs"><div value="a">Alpha</div><div value="b">Beta</div><div value="c">Gamma <button type="button">close</button></div></div>' +
    '<section data-value="a"><span>Panel A</span></section><section data-value="b"><span>Panel B</span></section><section data-value="c"><span>Panel C</span></section></vera-tabs>';
  document.body.append(holder);
  made.push(holder);
  await frame();
  const el = holder.firstElementChild;
  const [a, b, c] = tabs(el);
  const close = c.querySelector('button');
  close.focus();
  expect(document.activeElement === close, `CONTROL, ${ON}: focus is on the close button in C`).to.equal(true);
  expect([a, b, c].map((tab) => tab.getAttribute('tabindex')), 'CONTROL: the stop is on the selected tab').to.deep.equal(['-1', '0', '-1']);
  el.setAttribute('findable', 'false');
  await frame();
  expect(el.querySelector('[data-value="c"]').getAttribute('hidden'), 'CONTROL: the findable change applied').to.equal('');
  expect([a, b, c].map((tab) => tab.getAttribute('tabindex')), 'the selected tab kept the stop').to.deep.equal(['-1', '0', '-1']);
});

it('a value written by code scrolls its tab into the row of tabs, and not the page (CONTROL: it was out of sight)', async () => {
  const el = await mount();
  el.style.cssText = 'display:block;inline-size:90px;margin-block-start:200vh';
  const list = el.querySelector('[slot="tabs"]');
  const last = tabs(el).at(-1);
  const inside = () => last.getBoundingClientRect().right <= list.getBoundingClientRect().right + 1;
  expect(inside(), `${ON}: CONTROL`).to.equal(false);
  const at = scrollY;
  el.value = 'c';
  await until(inside, `${ON}: in sight`, 2000);
  expect(scrollY, `${ON}: the page stays`).to.equal(at);
});

it('tabs with look none inside looked tabs have no look (CONTROL: the outer ones do)', async () => {
  const el = await mount();
  el.querySelector('section').innerHTML = `<vera-tabs data-vera-look="none">${MARKUP}</vera-tabs>`;
  await frame();
  const inner = el.querySelector('vera-tabs');
  expect(getComputedStyle(el.querySelector('[slot="tabs"]')).display, `${ON}: CONTROL`).to.equal('flex');
  expect(inner.querySelector('[role="tab"]') !== null, `${ON}: CONTROL, it is served`).to.equal(true);
  expect(getComputedStyle(inner.querySelector('[slot="tabs"]')).display, ON).to.equal('block');
});

it('inactive panels are hidden="until-found" where the engine has it, plain hidden elsewhere and with findable="false"', async () => {
  const el = await mount();
  const panel = el.querySelector('[data-value="c"]');
  expect(panel.getAttribute('hidden'), `${ON}: an inactive panel`).to.equal(UNTIL_FOUND ? 'until-found' : '');
  /** An until-found panel keeps its box and hides its contents, so the contents are what a reader cannot see. */
  expect(el.querySelector('[data-value="a"] span').checkVisibility(), 'CONTROL: the shown panel\'s text is visible').to.equal(true);
  expect(panel.querySelector('span').checkVisibility(), `${ON}: the inactive panel's text is not`).to.equal(false);
  expect(panel.hasAttribute('tabindex'), 'and the inactive panel is out of the Tab order').to.equal(false);
  const plain = await mount('findable="false"');
  expect(plain.querySelector('[data-value="c"]').getAttribute('hidden'), 'findable="false"').to.equal('');
});

it('the accessibility tree has the shown panel alone, before and after a change and a find (CONTROL: the three tabs are in it)', async function () {
  const el = await mount();
  const read = async () => (await executeServerCommand('ax-tree')).nodes;
  const parts = (nodes, role) => nodes.filter((node) => node.role === role).map((node) => node.name);
  let nodes = await read();
  if (nodes === null) return this.skip();
  expect(parts(nodes, 'tab'), `${ON}: CONTROL`).to.deep.equal(['Alpha', 'Beta', 'Gamma']);
  expect(parts(nodes, 'tabpanel'), `${ON}: as it comes`).to.deep.equal(['Alpha']);
  tabs(el)[1].click();
  await frame();
  nodes = await read();
  expect(parts(nodes, 'tabpanel'), `${ON}: after a press`).to.deep.equal(['Beta']);
  el.querySelector('[data-value="c"]').dispatchEvent(new Event('beforematch', { bubbles: true }));
  await frame();
  nodes = await read();
  expect(parts(nodes, 'tabpanel'), `${ON}: after a find`).to.deep.equal(['Gamma']);
});

it('findable written after the tabs are set up hides the inactive panels the new way, and taken off, the old way again', async () => {
  const el = await mount();
  const panel = el.querySelector('[data-value="c"]');
  const findable = UNTIL_FOUND ? 'until-found' : '';
  expect(panel.getAttribute('hidden'), `CONTROL, ${ON}: as served`).to.equal(findable);
  el.setAttribute('findable', 'false');
  await frame();
  expect(panel.getAttribute('hidden'), 'findable="false" written later').to.equal('');
  expect(el.querySelector('[data-value="a"]').hasAttribute('hidden'), 'the shown panel stays shown').to.equal(false);
  el.removeAttribute('findable');
  await frame();
  expect(panel.getAttribute('hidden'), `${ON}: findable taken off`).to.equal(findable);
});

it('a beforematch in a hidden panel chooses its tab, with reason "find" and not cancelable', async () => {
  const el = await mount();
  const heard = [];
  el.addEventListener('beforetabchange', (event) => heard.push(['before', event.detail.reason, event.cancelable]));
  el.addEventListener('tabchange', (event) => heard.push(['change', event.detail.value, event.detail.reason]));
  el.querySelector('[data-value="c"]').dispatchEvent(new Event('beforematch', { bubbles: true }));
  await frame();
  expect(heard).to.deep.equal([['before', 'find', false], ['change', 'c', 'find']]);
  expect(selected(el)).to.equal('c');
});

/** Where the line of a list is drawn, in the window: its place in the list (what it scrolls with), and what a move has it short of that. */
const drawn = (el) => {
  const list = el.querySelector('[slot="tabs"]');
  const after = getComputedStyle(list, '::after');
  if (after.content === 'none') return null;
  const box = list.getBoundingClientRect();
  const { a, d, e, f } = new DOMMatrix(after.transform);
  const [width, height] = [parseFloat(after.width), parseFloat(after.height)];
  return {
    left: box.left + list.clientLeft - list.scrollLeft + parseFloat(after.left) + e,
    top: box.top + list.clientTop - list.scrollTop + parseFloat(after.top) + f,
    width: width * a,
    height: height * d,
  };
};
const moving = () => document.getAnimations().filter((one) => one.effect?.pseudoElement === '::after');
const near = (one, other, what) => {
  for (const key of ['left', 'top', 'width', 'height']) expect(one[key], `${ON}: ${what}, ${key}, ${JSON.stringify([one, other])}`).to.be.closeTo(other[key], 1.1);
};

for (const [name, attributes] of [['in a row', ''], ['right to left', 'dir="rtl"'], ['one under the other', 'orientation="vertical"']])
  it(`${name}: the line is under the chosen tab, and moves there from the last one, from where it is drawn in the middle of a move too`, async function () {
    if (!ANCHORED) return this.skip();
    const el = await mount(attributes, MARKUP.replace('Beta', 'A much longer name'));
    const [one, two, three] = tabs(el);
    const box = one.getBoundingClientRect();
    const first = drawn(el);
    if (attributes.includes('vertical')) {
      /** A computed length is text, rounded by the engine: Firefox says 35.2px of a box of 35.19999694824219. */
      expect(first.height, ON).to.be.closeTo(box.height, 0.01);
      expect(first.width, ON).to.equal(2);
    } else near(first, { left: box.left, top: box.bottom - 2, width: box.width, height: 2 }, 'at rest');
    expect(moving().length, `${ON}: nothing moves as it comes`).to.equal(0);

    two.click();
    await until(() => moving().length === 1, `${ON}: it moves`, 1000);
    const [move] = moving();
    move.pause();
    move.currentTime = 0;
    near(drawn(el), first, 'it begins at the last one');
    move.currentTime = 60;
    const middle = drawn(el);
    const across = attributes.includes('vertical') ? 'top' : 'left';
    expect(Math.abs(middle[across] - first[across]), `${ON}: CONTROL, on its way`).to.be.above(3);
    three.click();
    /** The older one runs out under it, a moment before; held here, it is ended by hand. */
    await until(() => moving().length === 2, `${ON}: another move`, 1000);
    const next = moving().find((other) => other !== move);
    next.pause();
    next.currentTime = 0;
    near(drawn(el), middle, 'the next begins where it was');
    move.finish();
    near(drawn(el), middle, 'the end of the older one shows nowhere');
    next.finish();
    expect(moving().length, ON).to.equal(0);
    const end = three.getBoundingClientRect();
    if (across === 'left') near(drawn(el), { left: end.left, top: end.bottom - 2, width: end.width, height: 2 }, 'at its end');
    else expect(drawn(el).top, ON).to.be.closeTo(end.top, 0.6);
  });

it('the line does not move under reduced motion (CONTROL: it does otherwise)', async function () {
  if (!ANCHORED) return this.skip();
  const el = await mount();
  tabs(el)[1].click();
  await frame();
  expect(moving().length, `${ON}: CONTROL`).to.equal(1);
  moving()[0].finish();
  await emulateMedia({ reducedMotion: 'reduce' });
  try {
    tabs(el)[2].click();
    await frame();
    expect(moving().length, ON).to.equal(0);
    const [line, tab] = [drawn(el), tabs(el)[2].getBoundingClientRect()];
    near(line, { left: tab.left, top: tab.bottom - 2, width: tab.width, height: 2 }, 'it is there at once');
  } finally {
    await emulateMedia({ reducedMotion: 'no-preference' });
  }
});

/** A page's own `::after`: on the list where the look is off, and on its tabs (a badge) where it is on. */
const page = (css) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  made.push(style);
};

it("without the look a page's own ::after on the list is not moved (CONTROL: it is drawn, and the choice changed)", async () => {
  page('.own [slot="tabs"]::after{content:"";display:block;width:30px;height:4px;background:red}');
  const el = await mount('class="own" data-vera-look="none"');
  tabs(el)[1].click();
  await frame();
  expect([selected(el), getComputedStyle(el.querySelector('[slot="tabs"]'), '::after').width], `${ON}: CONTROL`).to.deep.equal(['b', '30px']);
  expect(moving().length, ON).to.equal(0);
});

it("a page's badge, an ::after on its tabs, is the same on the chosen tab as on another, and does not move", async () => {
  page('.badge [role="tab"]::after{content:"3";margin-left:4px}');
  const el = await mount('class="badge"');
  tabs(el)[1].click();
  await frame();
  const read = (tab) => {
    const { content, position, marginLeft, backgroundColor, transform, height } = getComputedStyle(tab, '::after');
    return { content, position, marginLeft, backgroundColor, transform, height };
  };
  expect(read(tabs(el)[1]), ON).to.deep.equal(read(tabs(el)[0]));
  expect([read(tabs(el)[1]).content, read(tabs(el)[1]).position], `${ON}: CONTROL`).to.deep.equal(['"3"', 'static']);
  expect(moving().filter((one) => one.effect.target.getAttribute('role') === 'tab').length, ON).to.equal(0);
});

it("a page's own transform on the line, a short one, is what a move begins and ends with (CONTROL: the line is short at rest)", async function () {
  if (!ANCHORED) return this.skip();
  page('.short [slot="tabs"]::after{transform:scaleX(.6)}');
  const el = await mount('class="short"');
  const [one, two] = tabs(el);
  const short = (tab) => {
    const box = tab.getBoundingClientRect();
    return { left: box.left, top: box.bottom - 2, width: box.width * 0.6, height: 2 };
  };
  near(drawn(el), short(one), 'CONTROL, at rest');
  two.click();
  await until(() => moving().length === 1, `${ON}: it moves`, 1000);
  const [move] = moving();
  move.pause();
  move.currentTime = 0;
  near(drawn(el), short(one), 'it begins as it was');
  move.currentTime = 159.9;
  near(drawn(el), short(two), 'a moment before its end');
  move.finish();
  near(drawn(el), short(two), 'and after it, with no jump');
});

it('in a list that scrolls sideways the line comes from the last tab, and ends under the chosen one (CONTROL: the list scrolled)', async function () {
  if (!ANCHORED) return this.skip();
  const el = await mount('style="display:block;width:150px"');
  const list = el.querySelector('[slot="tabs"]');
  const [one, , three] = tabs(el);
  /** By `value`, which scrolls the list to its tab: a press leaves the list where it is. */
  el.value = 'c';
  await until(() => moving().length === 1, `${ON}: it moves`, 1000);
  await until(() => list.scrollLeft > 0, `${ON}: CONTROL, scrolled`, 1000);
  const [move] = moving();
  move.pause();
  move.currentTime = 0;
  const under = (tab) => {
    const box = tab.getBoundingClientRect();
    return { left: box.left, top: box.bottom - 2, width: box.width, height: 2 };
  };
  near(drawn(el), under(one), 'it begins at the last one');
  move.finish();
  near(drawn(el), under(three), 'at its end');
});

it('a press on a tab that is partly cut off brings all of it into the list, and moves nothing else (CONTROL: it was cut off)', async () => {
  const el = await mount('style="display:block;width:150px"');
  el.parentElement.style.cssText = 'width:120px;height:60px;overflow:auto';
  const list = el.querySelector('[slot="tabs"]');
  const [one, two, three] = tabs(el);
  const press = async (tab, x) => {
    const box = tab.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(x(box)), Math.round(box.top + box.height / 2)] });
    await until(() => tab.getAttribute('aria-selected') === 'true', `${ON}: ${tab.textContent} is chosen`, 1000);
  };
  const cut = (tab) => {
    const [at, box] = [tab.getBoundingClientRect(), list.getBoundingClientRect()];
    return Math.max(0, box.left - at.left, at.right - box.right);
  };
  const around = () => [el.parentElement.scrollLeft, el.parentElement.scrollTop, window.scrollX, window.scrollY];
  const still = around();
  const end = Math.min(list.getBoundingClientRect().right, el.parentElement.getBoundingClientRect().right);

  /** Put so that a few pixels of the last tab are in view. */
  list.scrollLeft += three.getBoundingClientRect().left - (end - 12);
  expect(cut(three), `${ON}: CONTROL, the last is cut off`).to.be.above(2);
  await press(three, (box) => box.left + 6);
  expect(cut(three), `${ON}: all of it`).to.be.at.most(0.1);
  expect(around(), `${ON}: what is around the list has not moved`).to.deep.equal(still);

  const at = list.scrollLeft;
  if (cut(two) === 0) {
    await press(two, (box) => (box.left + box.right) / 2);
    expect(list.scrollLeft, `${ON}: one that is whole in view moves nothing`).to.equal(at);
  }
  expect(cut(one), `${ON}: CONTROL, the first is cut off now`).to.be.above(2);
  one.click();
  expect(cut(one), `${ON}: the nearest edge, the other way`).to.be.at.most(0.1);
});

it("two tab sets' indicators each sit under their own selected tab, also with the page's position: static on the lists (CONTROL: the two selected tabs are at different places)", async function () {
  if (!ANCHORED) return this.skip();
  /** The lists unpositioned by the page: the indicators' containing block is then the holder, shared by both sets. */
  const holder = document.createElement('div');
  holder.style.position = 'relative';
  holder.innerHTML = `<style>.static-lists [data-vera-part="tablist"]{position:static}</style><div class="static-lists"><vera-tabs>${MARKUP}</vera-tabs><vera-tabs value="c">${MARKUP}</vera-tabs></div>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  const sets = [...holder.querySelectorAll('vera-tabs')];
  const left = (node) => node.getBoundingClientRect().left - holder.getBoundingClientRect().left;
  const own = sets.map((set) => tabs(set).find((tab) => tab.getAttribute('aria-selected') === 'true'));
  expect(Math.abs(left(own[0]) - left(own[1])), 'CONTROL: the selected tabs are apart').to.be.greaterThan(20);
  const under = (set, tab) => Math.abs(parseFloat(getComputedStyle(set.querySelector('[data-vera-part="tablist"]'), '::after').left) - left(tab)) < 1;
  /** Read once the slides end: mid-slide an indicator can pass its own tab on the way to another set's. */
  await until(() => document.getAnimations().length === 0, 'no slide running', 2000);
  expect(under(sets[0], own[0]), "the first set's indicator under its own tab").to.equal(true);
  expect(under(sets[1], own[1]), "the second set's indicator under its own tab").to.equal(true);
});

it('a page reset hiding [hidden] with display: none blocks find-in-page, and development says so once (tabs-until-found-blocked; CONTROL: without the reset, nothing)', async function () {
  if (!UNTIL_FOUND) return this.skip();
  const realWarn = console.warn;
  const warned = [];
  console.warn = (...args) => warned.push(args.map(String).join(' '));
  try {
    await mount();
    expect(warned.filter((line) => line.includes('tabs-until-found-blocked')), 'CONTROL: no reset, nothing said').to.deep.equal([]);
    const reset = document.createElement('style');
    reset.textContent = '[hidden] { display: none !important; }';
    document.head.append(reset);
    made.push(reset);
    const el = await mount();
    tabs(el)[1].click();
    await frame();
    const lines = warned.filter((line) => line.includes('tabs-until-found-blocked'));
    expect(lines.length, `${ON}: said once though the selection changed`).to.equal(1);
  } finally {
    console.warn = realWarn;
  }
});
