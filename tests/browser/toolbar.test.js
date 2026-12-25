/**
 * **<vera-toolbar> in real engines**: the tab stop and the keys a user presses, a text field keeping its caret keys
 * (the caret really moves, then the edge leaves), right to left, Space on a pressed toggle, and the look in forced
 * colors. jsdom has no real focus, caret movement, `:dir()` or layout, so these are the engines' rows.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/toolbar';
import { defineAs } from '@vera-components/toolbar/element';
import { ON } from './engine.js';
import { legible } from './legible.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const FORMAT =
  '<button id="bold" type="button" aria-pressed="false">Bold</button>' +
  '<button id="italic" type="button" aria-pressed="false">Italic</button>' +
  '<hr id="rule">' +
  '<input id="find" aria-label="Find" value="abc">' +
  '<button id="go" type="button">Go</button>';

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (inner = FORMAT, attributes = 'aria-label="Formatting"') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><vera-toolbar ${attributes}>${inner}</vera-toolbar><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  return holder.querySelector('vera-toolbar');
};
const focusedId = () => document.activeElement?.id || document.activeElement?.className;

it('one tab stop: Tab enters on the first control and the next Tab leaves; Tab back returns to the control last used (CONTROL: unwired, a press per control)', async () => {
  const el = await mount();
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: the first control`).to.equal('bold');
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: Right moves`).to.equal('italic');
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: out in one press`).to.equal('after');
  await sendKeys({ press: 'Shift+Tab' });
  expect(focusedId(), `${ON}: back on the control last used`).to.equal('italic');
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><x-toolbar-unwired>${FORMAT}</x-toolbar-unwired><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  holder.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement.id, `${ON}: CONTROL: unwired, the second Tab reaches the second control`).to.equal('italic');
});

/**
 * Whether Home takes the caret to the start of a plain field outside any toolbar: the platform's answer. On macOS,
 * Playwright's Firefox 159 and WebKit 27 leave it where it was (the line's start is Cmd+Left there); elsewhere it goes
 * to 0. The plain field starts at 1, not where the toolbar's field is, so the answer is read as moved or not.
 */
const homeMovesTheCaret = async () => {
  const plain = document.body.appendChild(document.createElement('input'));
  plain.setAttribute('aria-label', 'plain');
  plain.value = 'abc';
  plain.focus();
  plain.setSelectionRange(1, 1);
  await sendKeys({ press: 'Home' });
  const at = plain.selectionStart;
  plain.remove();
  expect([0, 1], `${ON}: PIN: Home in a plain field moves the caret to the start or leaves it`).to.include(at);
  if (!navigator.platform.startsWith('Mac')) expect(at, `${ON}: PIN: off macOS, Home in a plain field moves the caret to the start`).to.equal(0);
  return at === 0;
};

it('a text field: Left moves the caret until the start, then leaves; Right likewise at the end; Home stays in the field and does there what it does in a plain one', async () => {
  const moves = await homeMovesTheCaret();
  const el = await mount();
  const find = el.querySelector('#find');
  find.focus();
  find.setSelectionRange(3, 3);
  await sendKeys({ press: 'ArrowLeft' });
  expect(document.activeElement, `${ON}: kept`).to.equal(find);
  expect(find.selectionStart, `${ON}: the caret moved`).to.equal(2);
  let home = null;
  const heard = (event) => {
    if (event.key === 'Home') home = event.defaultPrevented;
  };
  window.addEventListener('keydown', heard);
  await sendKeys({ press: 'Home' });
  window.removeEventListener('keydown', heard);
  expect(home, `${ON}: CONTROL, Home was heard, and the toolbar left it to the field`).to.equal(false);
  expect(document.activeElement, `${ON}: Home is the field's`).to.equal(find);
  expect(find.selectionStart, `${ON}: Home does here what it does in a plain field (${moves ? 'to the start' : 'stays'})`).to.equal(moves ? 0 : 2);
  find.setSelectionRange(0, 0);
  await sendKeys({ press: 'ArrowLeft' });
  expect(focusedId(), `${ON}: at the start, Left leaves the field (over the separator)`).to.equal('italic');
  find.focus();
  find.setSelectionRange(3, 3);
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: at the end, Right leaves`).to.equal('go');
});

it('typing in the field types: letters and Space are never taken', async () => {
  const el = await mount();
  const find = el.querySelector('#find');
  find.focus();
  find.select();
  await sendKeys({ type: 'a b' });
  expect(find.value, `${ON}`).to.equal('a b');
  expect(document.activeElement, `${ON}`).to.equal(find);
});

it('right to left: Left moves forward (CONTROL: left to right it moves back)', async () => {
  const el = await mount(FORMAT, 'aria-label="Formatting" dir="rtl"');
  el.querySelector('#bold').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(focusedId(), `${ON}: rtl`).to.equal('italic');
  el.removeAttribute('dir');
  await sendKeys({ press: 'ArrowLeft' });
  expect(focusedId(), `${ON}: CONTROL: ltr, Left goes back`).to.equal('bold');
});

it('with toggles: Space on a pressed toggle flips it once, and toolbartoggle says keyboard', async () => {
  const el = await mount(FORMAT, 'aria-label="Formatting" toggles');
  const reasons = [];
  el.addEventListener('toolbartoggle', (event) => reasons.push(event.detail.reason));
  el.querySelector('#bold').focus();
  await sendKeys({ press: 'Space' });
  expect(el.querySelector('#bold').getAttribute('aria-pressed'), `${ON}`).to.equal('true');
  expect(reasons, `${ON}`).to.deep.equal(['keyboard']);
});

it('on a background of the page\'s a pressed toggle keeps words that can be read, and shows the edge; a <vera-button> that is a radio is left to its own sheet', async () => {
  const el = await mount(`<style>button{background:#fff}</style>${FORMAT}<button type="button" role="radio" aria-checked="true" data-vera-button id="own">Own</button>`, 'aria-label="Formatting" toggles style="color-scheme:light"');
  const bold = el.querySelector('#bold');
  bold.click();
  expect(getComputedStyle(bold).backgroundColor, `${ON}: CONTROL, the page's`).to.equal('rgb(255, 255, 255)');
  expect(legible(bold), ON).to.deep.equal([true, true]);
  expect(getComputedStyle(el.querySelector('#own')).boxShadow, `${ON}: not ours to draw`).to.equal('none');
});

it('the look: a row with a vertical separator line; a pressed toggle has a tint and an edge; forced colors outline it in Highlight', async () => {
  const el = await mount(FORMAT, 'aria-label="Formatting" toggles');
  expect(getComputedStyle(el).display, `${ON}`).to.equal('flex');
  const rule = el.querySelector('#rule');
  expect(rule.getBoundingClientRect().width, `${ON}: a 1px line`).to.equal(1);
  expect(rule.getBoundingClientRect().height, `${ON}: as tall as the row`).to.be.greaterThan(10);
  const bold = el.querySelector('#bold');
  const before = getComputedStyle(bold).backgroundColor;
  bold.click();
  expect(getComputedStyle(bold).backgroundColor, `${ON}: pressed has a tint`).to.not.equal(before);
  expect(legible(bold), `${ON}: its words, and the edge`).to.deep.equal([true, true]);
  await emulateMedia({ forcedColors: 'active' });
  try {
    if (matchMedia('(forced-colors: active)').matches) {
      const probe = document.createElement('span');
      probe.style.color = 'Highlight';
      document.body.append(probe);
      const highlight = getComputedStyle(probe).color;
      probe.remove();
      const { outlineStyle, outlineColor } = getComputedStyle(bold);
      expect([outlineStyle, outlineColor], `${ON}: an outline in Highlight`).to.deep.equal(['solid', highlight]);
      expect(getComputedStyle(el.querySelector('#italic')).outlineStyle, `${ON}: CONTROL, one that is off`).to.equal('none');
    }
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});

it('a first control the page does not render is passed: Tab enters on the first one shown, which becomes the stop, and the next Tab leaves (CONTROL: before focus, nothing is written)', async () => {
  const el = await mount('<button type="button" id="b2" style="display:none">Bold</button><button type="button" id="i2">Italic</button><button type="button">Undo</button>');
  expect(el.querySelector('#i2').hasAttribute('tabindex'), `${ON}: CONTROL, no tabindex before focus enters`).to.equal(false);
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement, `${ON}: Tab entered on the first control shown`).to.equal(el.querySelector('#i2'));
  expect(el.querySelector('#i2').getAttribute('tabindex'), `${ON}: it is the stop`).to.equal('0');
  expect(el.querySelector('#b2').getAttribute('tabindex'), `${ON}: the unrendered one is not`).to.equal('-1');
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement, `${ON}: the next Tab left the toolbar`).to.equal(el.parentElement.querySelector('.after'));
});

it('Shift+Tab from after the toolbar enters on its last control, which becomes the stop; the next Shift+Tab leaves', async () => {
  const el = await mount('<button type="button" id="f3">Bold</button><button type="button">Italic</button><button type="button" id="l3">Undo</button>');
  el.parentElement.querySelector('.after').focus();
  await sendKeys({ press: 'Shift+Tab' });
  expect(document.activeElement, `${ON}: entered on the last control`).to.equal(el.querySelector('#l3'));
  expect(el.querySelector('#l3').getAttribute('tabindex'), `${ON}: it is the stop`).to.equal('0');
  expect(el.querySelector('#f3').getAttribute('tabindex'), `${ON}`).to.equal('-1');
  await sendKeys({ press: 'Shift+Tab' });
  expect(document.activeElement, `${ON}: the next Shift+Tab left`).to.equal(el.parentElement.querySelector('.before'));
});

it('a toolbar of role-only controls (spans with role="button") is reachable by Tab, and roving runs once inside (CONTROL: a span the author made focusable keeps its own tabindex)', async () => {
  const el = await mount('<span role="button" id="s1">Bold</span><span role="button" id="s2">Italic</span><span role="button" id="s3" tabindex="-1">Undo</span>');
  expect(el.querySelector('#s3').getAttribute('tabindex'), `${ON}: CONTROL, the author's own value is left`).to.equal('-1');
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement, `${ON}: Tab entered`).to.equal(el.querySelector('#s1'));
  await sendKeys({ press: 'ArrowRight' });
  expect(document.activeElement, `${ON}: the arrow moved`).to.equal(el.querySelector('#s2'));
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement, `${ON}: one stop, the next Tab left`).to.equal(el.parentElement.querySelector('.after'));
});

/** The tag is defined after the user's focus landed in the served markup, as a page whose script arrives late does. */
it('focus that arrived before setup (a served button the user focused first): Right moves on and Tab leaves (CONTROL: the tag was not defined when focus arrived)', async () => {
  const tag = 'x-late-toolbar';
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><${tag} aria-label="Formatting"><button type="button" id="p1">Bold</button><button type="button" id="p2">Italic</button><button type="button">Undo</button></${tag}><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  holder.querySelector('#p1').focus();
  expect(customElements.get(tag), `${ON}: CONTROL, not defined yet`).to.equal(undefined);
  expect(document.activeElement, `${ON}: CONTROL, the served button has focus`).to.equal(holder.querySelector('#p1'));
  defineAs(tag);
  await frame();
  expect(holder.querySelector(tag).getAttribute('role'), `${ON}: CONTROL, defined now`).to.equal('toolbar');
  await sendKeys({ press: 'ArrowRight' });
  expect(document.activeElement, `${ON}: Right moved`).to.equal(holder.querySelector('#p2'));
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement, `${ON}: one stop, Tab left`).to.equal(holder.querySelector('.after'));
});

/** Used, left, hidden, changed while hidden by `change`, and shown again; then a real Tab from before it. */
const enterAfterHidden = async (change) => {
  const el = await mount();
  const before = el.parentElement.querySelector('.before');
  before.focus();
  await sendKeys({ press: 'Tab' });
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: CONTROL, used`).to.equal('italic');
  before.focus();
  el.style.display = 'none';
  expect(el.querySelector('#bold').checkVisibility(), `${ON}: CONTROL, hidden`).to.equal(false);
  change(el);
  await frame();
  el.style.display = '';
  await sendKeys({ press: 'Tab' });
  return el;
};
const stops = (el) => [...el.querySelectorAll('[tabindex="0"]')].map(({ id }) => id);

it('used, hidden, a label replaced while hidden, shown: Tab enters on the control last used, the one stop', async () => {
  const el = await enterAfterHidden((toolbar) => toolbar.querySelector('#go').replaceChildren('Start'));
  expect([focusedId(), stops(el)], ON).to.deep.equal(['italic', ['italic']]);
});

it('used, hidden, the control last used removed while hidden, shown: Tab enters on one that is left, the one stop, and the next Tab leaves', async () => {
  const el = await enterAfterHidden((toolbar) => toolbar.querySelector('#italic').remove());
  expect([focusedId(), stops(el)], ON).to.deep.equal(['bold', ['bold']]);
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), ON).to.equal('after');
});

it('the control last used removed from a toolbar that is shown: Tab still enters', async () => {
  const el = await mount();
  el.querySelector('#italic').focus();
  el.parentElement.querySelector('.before').focus();
  expect(stops(el), `${ON}: CONTROL`).to.deep.equal(['italic']);
  el.querySelector('#italic').remove();
  await frame();
  await sendKeys({ press: 'Tab' });
  expect([focusedId(), stops(el)], ON).to.deep.equal(['bold', ['bold']]);
});
