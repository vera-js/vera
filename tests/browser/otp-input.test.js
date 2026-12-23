/**
 * **<vera-otp-input> on real engines**: real keys type, walk and undo; a real paste is cleaned before maxlength cuts it, and
 * undone; complete, autosubmit and then Enter; which box is lit; the length the boxes are drawn from against the digits' own
 * pitch; a right-to-left page, forced colors, the look dropped, reset, and the field with no script.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/otp-input';
import { ON } from './engine.js';
import { expectUndoneAsOwnDeletion, pinOwnDeletionUndo } from './undo.js';
import { until } from './until.js';

wire([renderer]);

/** The room the look keeps inside the content box for WebKit's caret on macOS, taken from the end padding. */
const CARET = 2;
const CODE = 'id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6"';
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  await emulateMedia({ forcedColors: 'none' });
});
const put = (tag, html = '') => {
  const node = document.body.appendChild(document.createElement(tag));
  node.innerHTML = html;
  made.push(node);
  return node;
};
const mount = async (attributes = '', input = CODE, rest = '<button>Verify</button>') => {
  const form = put('form', `<label>Code <vera-otp-input ${attributes}><input ${input}></vera-otp-input></label>${rest}`);
  form.submits = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.submits++;
  });
  await frame();
  const el = form.querySelector('vera-otp-input');
  return { form, el, input: el.querySelector('input') };
};
const codes = (el) => {
  const log = [];
  el.addEventListener('otpcomplete', (event) => log.push(event.detail.value));
  return log;
};
const lit = (el) => (el.getAttribute('data-vera-otp-input-host') === 'lit' ? Number(el.style.getPropertyValue('--_vera-otp-lit')) : null);
/**
 * A paste as the engine announces it. Made, not by keys: those go through the machine's own clipboard, whose content is
 * the user's. What follows it, the cleaned edit and its undo, is the engine's own.
 */
const paste = (node, data) => {
  const event = new InputEvent('beforeinput', { inputType: 'insertFromPaste', data, bubbles: true, cancelable: true, composed: true });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};
/** What `name` (a system color) computes to here, where no color is forced. */
const system = (name) => {
  const probe = put('span');
  probe.style.cssText = `forced-color-adjust:none;color:${name}`;
  return getComputedStyle(probe).color;
};

it('typing completes the code once; the arrows and a script move the lit box; after the last character the last box is lit; blur puts it out', async () => {
  const { el, input } = await mount();
  const log = codes(el);
  expect(lit(el), `${ON}: not focused`).to.equal(null);
  input.focus();
  expect(lit(el), `${ON}: focus`).to.equal(0);
  await sendKeys({ type: '12345' });
  expect([lit(el), log], `${ON}: five`).to.deep.equal([5, []]);
  await sendKeys({ type: '6' });
  expect([lit(el), log], `${ON}: six`).to.deep.equal([5, ['123456']]);
  await sendKeys({ press: 'ArrowLeft' });
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => lit(el) === 4, `${ON}: the arrows`, 2000);
  input.setSelectionRange(1, 1);
  await until(() => lit(el) === 1, `${ON}: a script's selection`, 2000);
  input.blur();
  expect(lit(el), `${ON}: blur`).to.equal(null);
  expect(log, ON).to.deep.equal(['123456']);
});

it('a whole code pasted over a served one replaces it, and one undo brings the served one back (on every engine)', async () => {
  const { input } = await mount('', `${CODE} value="111111"`);
  input.focus();
  input.select();
  expect([paste(input, '222-222'), input.value], `${ON}: CONTROL, cleaned and pasted`).to.deep.equal([true, '222222']);
  await sendKeys({ press: 'ControlOrMeta+z' });
  expect(input.value, `${ON}: undone`).to.equal('111111');
});

it(`a pasted "123-456" keeps its six digits and undo brings back what was there as the user's own deletion does (on macOS WebKit: membership only) (CONTROL: one with nothing to clean is left to the browser)`, async () => {
  await pinOwnDeletionUndo('9');
  const { el, input } = await mount();
  const log = codes(el);
  input.focus();
  expect([paste(input, '123456'), input.value], `${ON}: CONTROL`).to.deep.equal([false, '']);
  await sendKeys({ type: '9' });
  input.select();
  let inputs = 0;
  input.addEventListener('input', () => inputs++);
  expect(paste(input, '123-456'), ON).to.equal(true);
  expect([input.value, inputs, log], `${ON}: pasted`).to.deep.equal(['123456', 1, ['123456']]);
  await sendKeys({ press: 'ControlOrMeta+z' });
  expectUndoneAsOwnDeletion(input.value, '9', `${ON}: undone`);
});

it(`a whole code pasted over a typed one replaces it, and one undo brings the old one back as the user's own deletion does (on macOS WebKit: membership only) (CONTROL: part of one is left to the browser)`, async () => {
  await pinOwnDeletionUndo('111111');
  const { el, input } = await mount();
  const log = codes(el);
  input.focus();
  await sendKeys({ type: '111111' });
  expect([paste(input, '22'), input.value], `${ON}: CONTROL`).to.deep.equal([false, '111111']);
  expect([paste(input, '222222'), input.value], ON).to.deep.equal([true, '222222']);
  await sendKeys({ press: 'ControlOrMeta+z' });
  expectUndoneAsOwnDeletion(input.value, '111111', `${ON}: undone`);
  expect(paste(input, '333-333'), ON).to.equal(true);
  expect(input.value, `${ON}: cleaned too`).to.equal('333333');
  expect(log[0], `${ON}: the first was told`).to.equal('111111');
  expect(log.at(-1), `${ON}: and the new one`).to.equal('333333');
});

it('a code of eight fits a window of 320px, its padding included', async () => {
  const { input } = await mount();
  input.maxLength = 8;
  await frame();
  const styles = getComputedStyle(input);
  const step = (parseFloat(styles.width) - CARET) / 8;
  expect(step >= 24, `${ON}: CONTROL, eight boxes of at least 24px: ${step}`).to.equal(true);
  const end = Math.min(2.5 * parseFloat(styles.fontSize), 0.08 * 320);
  const whole = parseFloat(styles.width) + parseFloat(styles.paddingInlineStart) + end - CARET;
  expect(whole < 320, `${ON}: ${whole}`).to.equal(true);
  expect(Math.abs(parseFloat(styles.paddingInlineEnd) - (Math.min(2.5 * parseFloat(styles.fontSize), 0.08 * innerWidth) - CARET)) < 1, `${ON}: ${styles.paddingInlineEnd}`).to.equal(true);
});

it('a value written by a script tells nothing and lights nothing (CONTROL: the edit after it does both)', async () => {
  const { el, input } = await mount();
  const log = codes(el);
  input.value = '123456';
  await frame();
  expect([log, lit(el)], ON).to.deep.equal([[], null]);
  input.focus();
  input.setSelectionRange(6, 6);
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ type: '7' });
  expect([log, lit(el)], `${ON}: CONTROL`).to.deep.equal([['123457'], 5]);
});

it('autosubmit submits once; then Enter sends nothing while the page holds its button disabled (CONTROL: enabled, Enter sends); canceled, none', async () => {
  const { form, el, input } = await mount('autosubmit');
  const button = form.querySelector('button');
  form.addEventListener('submit', () => (button.disabled = true));
  input.focus();
  await sendKeys({ type: '123456' });
  await until(() => form.submits === 1, `${ON}: autosubmit`, 2000);
  await sendKeys({ press: 'Enter' });
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ type: '7' });
  await frame();
  expect(form.submits, `${ON}: pending`).to.equal(1);
  button.disabled = false;
  el.addEventListener('otpcomplete', (event) => event.preventDefault());
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ type: '8' });
  await frame();
  expect(form.submits, `${ON}: canceled`).to.equal(1);
  await sendKeys({ press: 'Enter' });
  expect(form.submits, `${ON}: CONTROL, Enter`).to.equal(2);
});

it('a reset brings back the served value and the lit box follows', async () => {
  const { form, el, input } = await mount();
  input.focus();
  await sendKeys({ type: '1234' });
  expect(lit(el), `${ON}: CONTROL`).to.equal(4);
  form.reset();
  await until(() => lit(el) === 0, `${ON}: the reset`, 2000);
  expect(input.value, ON).to.equal('');
});

for (const size of [10, 16, 32])
  it(`at ${size}px a full code scrolls nothing, the input is as wide as its six steps and more, and a box is at least 24px`, async () => {
    const { el, input } = await mount();
    el.style.fontSize = `${size}px`;
    input.focus();
    await sendKeys({ type: '123456' });
    const style = getComputedStyle(input);
    /** The digits' own pitch: a span in the input's font and spacing. */
    const span = put('span', '0000000000');
    for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) span.style[name] = style[name];
    const pitch = span.getBoundingClientRect().width / 10;
    expect(pitch, `${ON}: CONTROL, the spacing is on`).to.be.greaterThan(24);
    /** The content box is six steps and the caret's room. */
    expect((parseFloat(style.width) - CARET) / 6, `${ON}: a step is the digits' pitch`).to.be.closeTo(pitch, 0.25);
    expect(input.scrollLeft, `${ON}: not scrolled`).to.equal(0);
    expect(input.scrollWidth - input.clientWidth, `${ON}: nothing overflows the content box, the caret's room included`).to.equal(0);
    /** A step less the gap the look draws between two boxes. */
    expect(pitch - size * 0.375, `${ON}: wide`).to.be.at.least(24);
    expect(input.getBoundingClientRect().height, `${ON}: tall`).to.be.at.least(24);
  });

it('right to left: the code still reads left to right (CONTROL: a plain input there does not)', async () => {
  const page = put('div', `<vera-otp-input><input aria-label="Code" ${CODE}></vera-otp-input><input id="plain">`);
  page.dir = 'rtl';
  await frame();
  expect(getComputedStyle(page.querySelector('#plain')).direction, `${ON}: CONTROL`).to.equal('rtl');
  expect(getComputedStyle(page.querySelector('#code')).direction, ON).to.equal('ltr');
});

it('forced colors: the boxes stay, in system colors (CONTROL: before, they are not)', async () => {
  const { input } = await mount();
  input.focus();
  const before = getComputedStyle(input);
  expect(before.forcedColorAdjust ?? 'auto', `${ON}: CONTROL`).to.equal('auto');
  expect(before.backgroundImage, `${ON}: CONTROL, the boxes`).to.include('gradient');
  await emulateMedia({ forcedColors: 'active' });
  /** An engine whose emulation does not reach the page has nothing to read. */
  if (!matchMedia('(forced-colors: active)').matches) return;
  const style = getComputedStyle(input);
  /** WebKit 27 has no such property. */
  if ('forcedColorAdjust' in style) expect(style.forcedColorAdjust, ON).to.equal('none');
  expect(style.backgroundImage, `${ON}: still drawn`).to.include('gradient');
  expect(style.color, ON).to.equal(system('CanvasText'));
  expect(style.getPropertyValue('--_vera-otp-ring').trim(), ON).to.equal('Highlight');
});

it('the outline goes only while a box is lit; a page rule of one element wins; look none drops the look and the behavior stays', async () => {
  const { el, input } = await mount();
  const page = document.head.appendChild(document.createElement('style'));
  made.push(page);
  input.focus();
  await sendKeys({ type: '1' });
  expect(getComputedStyle(input).outlineStyle, `${ON}: the lit box is the mark`).to.equal('none');
  el.setAttribute('data-vera-otp-input-host', '');
  expect(getComputedStyle(input).outlineWidth, `${ON}: CONTROL, none lit`).to.equal('2px');
  page.textContent = 'input{outline:5px solid red}';
  expect(getComputedStyle(input).outlineWidth, `${ON}: the page's`).to.equal('5px');
  page.textContent = '';
  const log = codes(el);
  el.setAttribute('data-vera-look', 'none');
  expect(getComputedStyle(input).backgroundImage, ON).to.equal('none');
  expect(getComputedStyle(input).letterSpacing, ON).to.equal('normal');
  await sendKeys({ type: '23456' });
  expect(log, `${ON}: the behavior`).to.deep.equal(['123456']);
});

it('what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  const { el } = await mount();
  expect(getComputedStyle(el).display, `${ON}: CONTROL`).to.equal('inline-block');
  el.hidden = true;
  expect(getComputedStyle(el).display, ON).to.equal('none');
});

it('the input is the same node, named by its label, in the form; a tag never defined is a working field too', async () => {
  const form = put('form', `<label>Code <vera-otp-never><input ${CODE}></vera-otp-never></label>`);
  const input = form.querySelector('input');
  input.focus();
  await sendKeys({ type: '123456' });
  expect(new FormData(form).get('code'), `${ON}: no script`).to.equal('123456');
  const host = document.createElement('vera-otp-input');
  form.querySelector('vera-otp-never').replaceWith(host);
  host.append(input);
  await frame();
  expect(host.firstChild === input && host.childNodes.length === 1, ON).to.equal(true);
  expect(input.hasAttribute('data-vera-otp-input'), `${ON}: CONTROL, served`).to.equal(true);
  expect(input.labels.length, ON).to.equal(1);
  expect(new FormData(form).get('code'), ON).to.equal('123456');
});

it('in a shadow root the lit box follows the caret (CONTROL: the document names only the outer host)', async () => {
  const outer = put('div');
  const root = outer.attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-otp-input><input aria-label="Code" ${CODE}></vera-otp-input>`;
  await frame();
  const el = root.firstElementChild;
  root.getElementById('code').focus();
  expect(document.activeElement === outer, `${ON}: CONTROL`).to.equal(true);
  await sendKeys({ type: '123' });
  expect(lit(el), ON).to.equal(3);
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => lit(el) === 2, `${ON}: the arrow`, 2000);
});

const security = (node, pseudo) => getComputedStyle(node, pseudo).getPropertyValue('-webkit-text-security');

it('masked: every character is a dot until the button shows it, look or no look, and the field is still a text field (CONTROL: unmasked, none is)', async () => {
  const { el, input } = await mount();
  expect(security(input), `${ON}: CONTROL`).to.equal('none');
  input.placeholder = '000000';
  el.setAttribute('masked', '');
  el.insertAdjacentHTML('beforeend', '<button type="button" data-vera-part="reveal" hidden>Show</button>');
  const button = el.querySelector('button');
  await until(() => button.getAttribute('aria-pressed') === 'false', `${ON}: the button served`, 2000);
  expect([security(input), security(input, '::placeholder')], ON).to.deep.equal(['disc', 'none']);
  el.setAttribute('data-vera-look', 'none');
  expect(security(input), `${ON}: no look`).to.equal('disc');
  el.removeAttribute('data-vera-look');
  const log = codes(el);
  input.focus();
  await sendKeys({ type: '12345' });
  expect(paste(input, '1-2'), `${ON}: a paste is cleaned as before`).to.equal(true);
  expect([input.type, input.inputMode, input.getAttribute('autocomplete'), input.value, log], ON).to.deep.equal(['text', 'numeric', 'one-time-code', '123451', ['123451']]);
  button.focus();
  await sendKeys({ press: 'Space' });
  await until(() => security(input) === 'none', `${ON}: shown`, 2000);
  expect([button.getAttribute('aria-pressed'), document.activeElement === button], ON).to.deep.equal(['true', true]);
  button.click();
  expect(security(input), `${ON}: hidden again`).to.equal('disc');
});

it("a dot is as wide as a digit, so it stands in its box, and a full masked code scrolls nothing", async () => {
  const { input } = await mount('masked');
  input.focus();
  await sendKeys({ type: '123456' });
  const style = getComputedStyle(input);
  const width = (masked) => {
    const span = put('span', '0000000000');
    for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) span.style[name] = style[name];
    span.style.setProperty('-webkit-text-security', masked);
    expect(security(span), `${ON}: CONTROL`).to.equal(masked);
    return span.getBoundingClientRect().width / 10;
  };
  expect(width('disc'), ON).to.be.closeTo(width('none'), 0.25);
  expect([input.scrollLeft, input.scrollWidth - input.clientWidth], ON).to.deep.equal([0, 0]);
});
