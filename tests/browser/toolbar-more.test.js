/**
 * **<vera-toolbar>'s More button in real engines**: the row folded to its width, what is hidden out of the arrows and Tab, the
 * press and Escape, where the focus goes, the edge at which it folds, and everything given back. Every control is a box of
 * 60 px and the button one of 50, with the look's 4 px gap, so what fits a width is known: n controls and the button take
 * 64n + 50, six controls 380.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/toolbar';
import { defineAs } from '@vera-components/toolbar/element';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);

const button = (id) => `<button type="button" class="box" id="${id}">${id}</button>`;
const MORE = '<button type="button" id="more" data-vera-part="more" hidden>More</button>';
const SIX = ['a', 'b', 'c', 'd', 'e', 'f'].map(button).join('');
const SHEET = '.box{inline-size:60px} #more{inline-size:50px} .box,#more{box-sizing:border-box;margin:0;padding:0;border:0;overflow:hidden}';

const errors = [];
addEventListener('error', (event) => errors.push(event.message));
let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
  expect(errors.splice(0), `${ON}: nothing thrown, and no ResizeObserver loop`).to.deep.equal([]);
});
/** The holder is what is resized; the toolbar fills it. */
const mount = (inner = SIX + MORE, { width = 250, attributes = '', tag = 'vera-toolbar', css = '' } = {}) => {
  const holder = document.createElement('div');
  holder.style.inlineSize = `${width}px`;
  holder.innerHTML = `<style>${SHEET}${css}</style><button class="before">before</button><${tag} aria-label="Formatting" ${attributes}>${inner}</${tag}><button class="after">after</button>`;
  const written = holder.querySelector(tag).outerHTML;
  document.body.append(holder);
  made.push(holder);
  return { holder, written, el: holder.querySelector(tag), to: (px) => (holder.style.inlineSize = `${px}px`) };
};
/** The ids of what has a box, in document order. */
const shown = (el) => [...el.querySelectorAll('[id]')].filter((node) => node.getClientRects().length > 0).map((node) => node.id).join(' ');
const reads = (el, want, why) => until(() => shown(el) === want, () => `${ON}: ${why}: "${want}", and it reads "${shown(el)}"`, 3000);
const focusedId = () => document.activeElement?.id || document.activeElement?.className;
const get = (el, id) => el.querySelector(`#${id}`);
const marks = (el) => el.querySelectorAll('[data-vera-toolbar-out]').length;

it('a row too long is one line that ends with the button, nothing moved and no hidden attribute written (CONTROL: without the button it wraps, unmarked)', async () => {
  const { el } = mount();
  const order = [...el.children];
  await reads(el, 'a b c more', 'folded');
  expect(new Set([...el.children].filter((node) => node.offsetWidth > 0).map((node) => node.offsetTop)).size, `${ON}: one line`).to.equal(1);
  expect(get(el, 'more').getBoundingClientRect().left, `${ON}: after the last control shown`).to.equal(get(el, 'c').getBoundingClientRect().right + 4);
  expect(get(el, 'more').getBoundingClientRect().right, `${ON}: inside the toolbar`).to.be.at.most(el.getBoundingClientRect().right);
  expect([...el.children], `${ON}: the same nodes in the same order`).to.deep.equal(order);
  expect(el.querySelectorAll('[hidden]').length, `${ON}: hidden is the author's`).to.equal(0);
  expect(get(el, 'more').getAttribute('aria-expanded'), `${ON}`).to.equal('false');
  expect(['role', 'aria-haspopup'].map((name) => get(el, 'more').getAttribute(name)), `${ON}: a disclosure, no menu`).to.deep.equal([null, null]);
  const { el: plain } = mount(SIX);
  await frames(6);
  expect(shown(plain), `${ON}: CONTROL`).to.equal('a b c d e f');
  expect(new Set([...plain.children].map((node) => node.offsetTop)).size, `${ON}: CONTROL: it wraps`).to.be.greaterThan(1);
  expect([marks(plain), plain.hasAttribute('data-vera-toolbar-row')], `${ON}: CONTROL: unmarked`).to.deep.equal([0, false]);
});

it('a toolbar without the button makes no ResizeObserver (CONTROL: one with it makes one)', async () => {
  const Native = window.ResizeObserver;
  let count = 0;
  window.ResizeObserver = class extends Native {
    constructor(callback) {
      super(callback);
      count++;
    }
  };
  try {
    const { el: plain } = mount(SIX);
    await until(() => plain.getAttribute('role') === 'toolbar', `${ON}: the toolbar to be set up`, 3000);
    await frames(3);
    expect(count, `${ON}: none`).to.equal(0);
    const { el } = mount();
    await reads(el, 'a b c more', 'folded');
    expect(count, `${ON}: CONTROL`).to.equal(1);
  } finally {
    window.ResizeObserver = Native;
  }
});

it('a press shows every control and the row wraps; another folds it', async () => {
  const { el } = mount();
  await reads(el, 'a b c more', 'folded');
  get(el, 'more').click();
  expect(shown(el), `${ON}: open`).to.equal('a b c d e f more');
  expect(get(el, 'more').getAttribute('aria-expanded'), `${ON}`).to.equal('true');
  expect(get(el, 'f').offsetTop, `${ON}: it wraps`).to.be.greaterThan(get(el, 'a').offsetTop);
  await frames(6);
  expect(shown(el), `${ON}: and it stays open`).to.equal('a b c d e f more');
  get(el, 'more').click();
  expect(shown(el), `${ON}: folded again`).to.equal('a b c more');
  expect(get(el, 'more').getAttribute('aria-expanded'), `${ON}`).to.equal('false');
});

it('Escape on a control inside closes it, with the focus on the button (CONTROL: closed, or with that control\'s own popup open, the key is left alone)', async () => {
  const { el } = mount();
  await reads(el, 'a b c more', 'folded');
  const taken = [];
  const heard = (event) => event.key === 'Escape' && taken.push(event.defaultPrevented);
  window.addEventListener('keydown', heard);
  try {
    get(el, 'a').focus();
    await sendKeys({ press: 'Escape' });
    get(el, 'more').click();
    get(el, 'f').focus();
    get(el, 'f').setAttribute('aria-expanded', 'true');
    await sendKeys({ press: 'Escape' });
    expect(shown(el), `${ON}: CONTROL: its own popup's key`).to.equal('a b c d e f more');
    get(el, 'f').removeAttribute('aria-expanded');
    await sendKeys({ press: 'Escape' });
  } finally {
    window.removeEventListener('keydown', heard);
  }
  expect(taken, `${ON}`).to.deep.equal([false, false, true]);
  expect(shown(el), `${ON}: closed`).to.equal('a b c more');
  expect(focusedId(), `${ON}`).to.equal('more');
});

it('the arrows pass over what is hidden, and reach it once it is shown', async () => {
  const { el } = mount();
  await reads(el, 'a b c more', 'folded');
  get(el, 'c').focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: from the last shown to the button`).to.equal('more');
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: and around`).to.equal('a');
  get(el, 'more').click();
  get(el, 'c').focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: open, the next control`).to.equal('d');
});

it('Tab passes over what is hidden before the arrows have ever been used', async () => {
  const { el, holder } = mount();
  await reads(el, 'a b c more', 'folded');
  holder.querySelector('.after').focus();
  await sendKeys({ press: 'Shift+Tab' });
  expect(focusedId(), `${ON}: the last thing shown, not the last written`).to.equal('more');
});

it('a field with the focus stays shown and focused as the row narrows, its text kept (CONTROL: without the focus it goes)', async () => {
  const inner = `${['a', 'b', 'c', 'd', 'e'].map(button).join('')}<input class="box" id="find" aria-label="Find">${MORE}`;
  const { el, to } = mount(inner, { width: 400 });
  await reads(el, 'a b c d e find', 'it all fits');
  get(el, 'find').focus();
  await sendKeys({ type: 'xy' });
  to(250);
  await reads(el, 'a b find more', 'the field stays, and the others make room');
  expect(focusedId(), `${ON}`).to.equal('find');
  await sendKeys({ type: 'z' });
  expect(get(el, 'find').value, `${ON}: still typing in it`).to.equal('xyz');
  get(el, 'a').focus();
  to(249);
  await reads(el, 'a b c more', 'CONTROL: measured without the focus');
});

it('the tab stop leaves a control that is hidden: Tab enters on the button (CONTROL: before, on the control last used)', async () => {
  const { el, holder, to } = mount(undefined, { width: 400 });
  await reads(el, 'a b c d e f', 'it all fits');
  get(el, 'f').focus();
  holder.querySelector('.after').focus();
  expect(get(el, 'f').getAttribute('tabindex'), `${ON}: CONTROL`).to.equal('0');
  to(250);
  await reads(el, 'a b c more', 'folded');
  expect([...el.querySelectorAll('[tabindex="0"]')].map((node) => node.id), `${ON}: one stop`).to.deep.equal(['more']);
  await sendKeys({ press: 'Shift+Tab' });
  expect(focusedId(), `${ON}`).to.equal('more');
  holder.querySelector('.after').focus();
  to(400);
  await reads(el, 'a b c d e f', 'it all fits again');
  expect([...el.querySelectorAll('[tabindex="0"]')].map((node) => node.id), `${ON}: the button gone, the stop is on a control`).to.deep.equal(['a']);
});

it('when everything fits again the button goes and it is closed, the focus on it going to the first control that was behind', async () => {
  const { el, to } = mount();
  await reads(el, 'a b c more', 'folded');
  get(el, 'more').focus();
  get(el, 'more').click();
  expect(get(el, 'more').getAttribute('aria-expanded'), `${ON}: CONTROL: open`).to.equal('true');
  to(400);
  await reads(el, 'a b c d e f', 'the button goes');
  expect(get(el, 'more').getAttribute('aria-expanded'), `${ON}`).to.equal('false');
  expect(focusedId(), `${ON}: never lost to the page`).to.equal('d');
  to(250);
  await reads(el, 'a b d more', 'narrow again it is folded, not open, the control with the focus in the third place');
});

it('at each width around an edge it folds as the width says, the same narrowing and widening, and is then still', async () => {
  const { el, to } = mount(undefined, { width: 400 });
  const at = (px) => (px >= 380 ? 'a b c d e f' : `${['a', 'b', 'c', 'd', 'e', 'f'].slice(0, Math.floor((px - 50) / 64)).join(' ')} more`);
  await reads(el, 'a b c d e f', 'it all fits');
  const widths = [382, 381, 380, 379, 378, 371, 370, 369, 243, 242, 241];
  for (const px of [...widths, ...[...widths].reverse()]) {
    to(px);
    await reads(el, at(px), `at ${px}`);
  }
  await frames(6);
  let changes = 0;
  const watch = new MutationObserver((records) => (changes += records.length));
  watch.observe(el, { attributes: true, subtree: true });
  await frames(10);
  expect(changes, `${ON}: at the edge, nothing is written again`).to.equal(0);
  to(241);
  await reads(el, at(241), 'CONTROL: narrower');
  expect(changes, `${ON}: CONTROL: the watch sees a fold`).to.be.greaterThan(0);
  watch.disconnect();
});

it('a separator goes with the controls it parted, and two never stand together', async () => {
  const { el } = mount(`${button('a')}<hr id="r1">${button('b')}<hr id="r2">${button('c')}${button('d')}${MORE}`, { width: 200 });
  await reads(el, 'a r1 b more', 'none at the end');
  get(el, 'b').hidden = true;
  await reads(el, 'a r1 c more', 'b hidden by its author, one separator between a and c');
});

it('a radio group goes whole', async () => {
  const group = `<span id="group" role="radiogroup" aria-label="Align">${['x', 'y', 'z'].map((id) => button(id).replace('<button', '<button role="radio" aria-checked="false"')).join('')}</span>`;
  const { el, to } = mount(button('a') + group + button('b') + MORE);
  await reads(el, 'a more', 'one of its radios would fit, and none is shown');
  to(310);
  await reads(el, 'a group x y z more', 'all of it');
});

it('a control its author hid is never shown, takes no room, and folds the row again when it is back', async () => {
  const { el } = mount(SIX.replace('id="b"', 'id="b" hidden').replace('id="d"', 'id="d" style="display:none"') + MORE);
  await reads(el, 'a c e more', 'the three that fit are the ones there');
  get(el, 'more').click();
  expect(shown(el), `${ON}: open, theirs stay hidden`).to.equal('a c e f more');
  get(el, 'more').click();
  get(el, 'f').hidden = true;
  await reads(el, 'a c e', 'nothing is left behind the button');
  get(el, 'f').hidden = false;
  await reads(el, 'a c e more', 'and it is back');
  expect([get(el, 'b').hidden, get(el, 'd').style.display], `${ON}: as written`).to.deep.equal([true, 'none']);
});

it('controls added, resized and removed are measured again, and so is the button when it comes late', async () => {
  const { el } = mount(button('a') + button('b'));
  await until(() => el.getAttribute('role') === 'toolbar', `${ON}: the toolbar to be set up`, 3000);
  el.insertAdjacentHTML('beforeend', MORE);
  await until(() => get(el, 'more').getAttribute('aria-expanded') === 'false', `${ON}: the late button to be served`, 3000);
  await reads(el, 'a b', 'it fits');
  el.insertAdjacentHTML('beforeend', button('c') + button('d'));
  await reads(el, 'a b more', 'what is written after the button goes first');
  get(el, 'a').style.inlineSize = '150px';
  await reads(el, 'a more', 'a wider control');
  get(el, 'a').remove();
  await reads(el, 'b c d', 'what is left fits: the button goes');
  const d = get(el, 'd');
  get(el, 'more').remove();
  await until(() => !el.hasAttribute('data-vera-toolbar-row'), `${ON}: the button removed, the toolbar wraps as one without it`, 3000);
  expect(d.offsetWidth, `${ON}`).to.equal(60);
});

it('right to left it folds the same, the button at the left', async () => {
  const { el } = mount(undefined, { attributes: 'dir="rtl"' });
  await reads(el, 'a b c more', 'folded');
  expect(get(el, 'more').getBoundingClientRect().right, `${ON}`).to.equal(get(el, 'c').getBoundingClientRect().left - 4);
});

it('a vertical toolbar shows every control and not the button (CONTROL: made a row, it folds)', async () => {
  const { el } = mount(undefined, { attributes: 'orientation="vertical"' });
  await reads(el, 'a b c d e f', 'a column');
  el.removeAttribute('orientation');
  await reads(el, 'a b c more', 'CONTROL: a row');
});

it('connected while not rendered, it folds once it is shown', async () => {
  const { el, holder } = mount(undefined, { css: '.off{display:none}', attributes: 'class="off"' });
  await until(() => get(el, 'more').hasAttribute('aria-expanded'), `${ON}: the button to be served`, 3000);
  await frames(3);
  expect(holder.querySelectorAll('.box[data-vera-toolbar-out]').length, `${ON}: nothing was measured`).to.equal(0);
  el.removeAttribute('class');
  await reads(el, 'a b c more', 'shown');
});

it('with the look off, under a page\'s own display on its controls, it folds', async () => {
  const { el } = mount(undefined, { attributes: 'data-vera-look="none"', css: 'div .box.box{display:inline-flex}' });
  await reads(el, 'a b c more', 'folded, with no gap');
  expect(getComputedStyle(get(el, 'a')).display, `${ON}: CONTROL: the page's display is on`).to.equal('inline-flex');
});

it('a toolbar as wide as its controls, in a flex row, folds as the row narrows and comes back as it widens', async () => {
  const { el, holder } = mount();
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;inline-size:500px';
  row.innerHTML = '<span style="flex:none;inline-size:100px"></span>';
  row.append(el);
  holder.append(row);
  await reads(el, 'a b c d e f', '400 px for it');
  row.style.inlineSize = '350px';
  await reads(el, 'a b c more', '250 px for it');
  row.style.inlineSize = '500px';
  await reads(el, 'a b c d e f', 'back');
});

it('controls in a wrapper with no box (display: contents), the button too, fold as the others do', async () => {
  const wrap = (inner) => `<span style="display:contents">${inner}</span>`;
  const { el, to } = mount(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => wrap(button(id))).join('') + wrap(MORE));
  await reads(el, 'a b c more', 'folded');
  to(400);
  await reads(el, 'a b c d e f', 'it all fits');
});

it('before the script every control is shown, and the button is not', async () => {
  const tag = 'x-late-more';
  const { el, written } = mount(undefined, { tag });
  expect(shown(el), `${ON}`).to.equal('a b c d e f');
  expect(el.outerHTML, `${ON}: as written`).to.equal(written);
  defineAs(tag);
  await reads(el, 'a b c more', 'CONTROL: then it folds');
});

it('removed, open or closed, everything it wrote is given back', async () => {
  for (const open of [false, true]) {
    const { el, written } = mount();
    await reads(el, 'a b c more', 'folded');
    get(el, 'a').focus();
    if (open) get(el, 'more').click();
    expect(el.outerHTML, `${ON}: CONTROL: it had written`).to.not.equal(written);
    el.remove();
    await until(() => el.outerHTML === written, () => `${ON}: ${open ? 'open' : 'closed'}: as written, and it is ${el.outerHTML}`, 3000);
  }
});
