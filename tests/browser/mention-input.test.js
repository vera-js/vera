/**
 * **<vera-mention-input> in the engines**: the list at the caret, in a scrolled and wrapped field, right to left and under a
 * transform; a choice by real keys and a real press with one undo; focus that stays; a page that grows no scroll bar; and axe.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/mention-input';
import { ON } from './engine.js';
import { expectUndoneAsOwnDeletion, pinOwnDeletionUndo } from './undo.js';
import { until } from './until.js';

wire([renderer]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const UNDO = /Mac/.test(navigator.platform) ? 'Meta+z' : 'Control+z';
const PEOPLE = '<option value="ann">Ann Lee</option><option value="bo">Bo Díez</option>';
let holder;
let field;
afterEach(() => holder.remove());
const mount = async (style = '', control = '<textarea style="inline-size:300px;block-size:120px;font:16px/20px monospace;padding:4px;border:1px solid"></textarea>') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.cssText = `padding:20px;${style}`;
  holder.innerHTML = `<vera-mention-input><label>Comment<br>${control}</label><datalist>${PEOPLE}</datalist></vera-mention-input>`;
  await frame();
  field = holder.querySelector('textarea,input');
  field.focus();
};
const list = () => holder.querySelector('[data-vera-part="list"]');
const isOpen = () => list().matches(':popover-open');
const opened = () => until(isOpen, `${ON}: open`, 2000);
const fill = (text) => {
  field.value = text;
  field.setSelectionRange(text.length, text.length);
};
/** From the field's border box to the list's corner nearer the text. */
const at = () => {
  const [a, b] = [field.getBoundingClientRect(), list().getBoundingClientRect()];
  return { x: b.left - a.left, right: b.right - a.left, y: b.top - a.top };
};

it('the list is under the trigger, not under the field, and moves with the text as the field scrolls', async () => {
  await mount();
  fill('one\ntwo ');
  await sendKeys({ type: '@a' });
  await opened();
  const letter = (() => {
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = '16px monospace';
    return canvas.measureText('m').width;
  })();
  /** Border and padding, four letters, then the second line's end and the hook's own 4 px. */
  expect(Math.abs(at().x - (5 + 4 * letter)) <= 2, `${ON}: ${at().x} for ${5 + 4 * letter}`).to.equal(true);
  expect(Math.abs(at().y - (5 + 40 + 4)) <= 3, `${ON}: ${at().y}`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  fill(`${'line\n'.repeat(20)}@`);
  field.scrollTop = field.scrollHeight;
  await frame();
  await sendKeys({ type: 'a' });
  await opened();
  await frame();
  const before = at().y;
  expect(before > 0 && before < 130, `${ON}: in sight, ${before}`).to.equal(true);
  const was = field.scrollTop;
  field.scrollTop -= 20;
  expect(was - field.scrollTop, `${ON}: CONTROL`).to.equal(20);
  await until(() => Math.abs(at().y - before - 20) <= 1, `${ON}: it follows the scroll`, 2000);
});

it('a word that wraps takes the list to the next line', async () => {
  await mount();
  fill(`${'x'.repeat(20)} `);
  await sendKeys({ type: '@a' });
  await opened();
  const first = at();
  await sendKeys({ press: 'Escape' });
  fill(`${'x'.repeat(26)} @aaaaaaaa`);
  holder.querySelector('datalist').innerHTML = '<option>aaaaaaaaaa</option>';
  await sendKeys({ type: 'a' });
  await until(() => isOpen() && at().y >= first.y + 18, `${ON}: on the second line`, 2000);
  expect(at().x < 20, `${ON}: at its start, ${at().x}`).to.equal(true);
});

it('right to left, its right edge is at the trigger; under a scale the place holds', async () => {
  await mount();
  /** The attribute: the hook reads `:dir()`, which does not hear the style property. */
  holder.dir = 'rtl';
  fill('אב ');
  await sendKeys({ type: '@a' });
  await opened();
  const { width } = field.getBoundingClientRect();
  expect(at().right < width && at().right > width - 80, `${ON}: ${at().right} of ${width}`).to.equal(true);
  holder.remove();
  await mount();
  fill('one\ntwo ');
  await sendKeys({ type: '@a' });
  await opened();
  const plain = at();
  holder.remove();
  await mount('transform:scale(1.5);transform-origin:0 0');
  fill('one\ntwo ');
  await sendKeys({ type: '@a' });
  await opened();
  expect(Math.abs(at().x - plain.x * 1.5) <= 3, `${ON}: ${at().x} for ${plain.x * 1.5}`).to.equal(true);
});

it('right to left by the style property alone: the list is in the window and under the line', async () => {
  await mount('direction:rtl');
  fill('אב ');
  await sendKeys({ type: '@a' });
  await opened();
  const box = list().getBoundingClientRect();
  expect(box.left >= -0.5 && box.right <= document.documentElement.clientWidth + 0.5 && at().y > 0, `${ON}: ${box.left} to ${box.right}, ${at().y}`).to.equal(true);
});

it("Enter takes the row and a press takes one, focus stays, and one undo brings the typed text back as the user's own deletion does (on macOS WebKit: membership only)", async () => {
  await pinOwnDeletionUndo('Hi @an', { tag: 'textarea' });
  await mount();
  await sendKeys({ type: 'Hi @an' });
  await opened();
  await sendKeys({ press: 'Enter' });
  expect(field.value, ON).to.equal('Hi @ann ');
  await sendKeys({ press: UNDO });
  expectUndoneAsOwnDeletion(field.value, 'Hi @an', `${ON}: undone`);
  /** Where the undo emptied the field (macOS WebKit), the press half starts from the same text. */
  if (field.value === '') fill('Hi @an');
  /** An undo may select what it brought back. */
  field.setSelectionRange(6, 6);
  await sendKeys({ press: 'Backspace' });
  await opened();
  await sendKeys({ press: 'Backspace' });
  await until(() => list().querySelectorAll('[role="option"]').length === 2, `${ON}: after the bare trigger`, 2000);
  const row = list().querySelectorAll('[role="option"]')[1].getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(row.left + 10), Math.round(row.top + row.height / 2)] });
  expect(field.value, `${ON}: pressed`).to.equal('Hi @bo ');
  expect(document.activeElement === field, ON).to.equal(true);
  await sendKeys({ type: '@' });
  await opened();
  await sendKeys({ press: 'Enter' });
  expect(field.value, `${ON}: Enter after the bare trigger`).to.equal('Hi @bo @\n');
});

it('a long text in the field gives the page no scroll bar while the caret is measured, and nothing is left behind', async () => {
  await mount();
  const high = document.documentElement.scrollHeight;
  fill(`${'line\n'.repeat(2000)}`);
  const count = holder.querySelectorAll('*').length;
  await sendKeys({ type: '@a' });
  await opened();
  expect(document.documentElement.scrollHeight, ON).to.equal(high);
  await sendKeys({ press: 'Escape' });
  expect(holder.querySelectorAll('*').length <= count + 3, `${ON}: only the drawn row`).to.equal(true);
});

it('a one-line field: under it, at the trigger', async () => {
  await mount('', '<input style="inline-size:300px;block-size:40px;font:16px monospace">');
  await sendKeys({ type: 'to @a' });
  await opened();
  expect(at().x > 20 && at().x < 60 && at().y >= 40, `${ON}: ${JSON.stringify(at())}`).to.equal(true);
});

it('axe finds nothing with the list open (CONTROL: an option outside a list is found)', async () => {
  if (window.axe === undefined)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  await mount();
  await sendKeys({ type: '@a' });
  await opened();
  await frame();
  const found = async () => (await window.axe.run(holder, { resultTypes: ['violations'] })).violations.map(({ id }) => id);
  await until(() => getComputedStyle(list()).opacity === '1', `${ON}: shown`, 2000);
  expect(await found(), ON).to.deep.equal([]);
  list().removeAttribute('role');
  expect(await found(), `${ON}: CONTROL`).to.include('aria-required-parent');
});

describe('the marks', () => {
  const marks = () => [...holder.querySelectorAll('[data-vera-part="marks"] mark')];
  const width = (text) => {
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = '16px monospace';
    return canvas.measureText(text).width;
  };
  /** From the field's border box: border 1, padding 4, lines of 20 px. */
  const from = (node) => {
    const [a, b] = [field.getBoundingClientRect(), node.getBoundingClientRect()];
    return { x: b.left - a.left, width: b.width, middle: (b.top + b.bottom) / 2 - a.top };
  };

  it('a known name is marked over its own letters (CONTROL: an unknown one is not)', async () => {
    await mount();
    fill('hi @ann, and @zed');
    field.blur();
    field.focus();
    await until(() => marks().length === 1, `${ON}: one mark`, 2000);
    expect(marks()[0].textContent).to.equal('@ann');
    const { x, width: wide, middle } = from(marks()[0]);
    expect(x, `${ON}: after "hi "`).to.be.closeTo(5 + width('hi '), 1.5);
    expect(wide, 'as wide as "@ann"').to.be.closeTo(width('@ann'), 1.5);
    expect(middle, 'on the first line').to.be.closeTo(5 + 10, 3);
    expect(holder.querySelector('[data-vera-part="marks"]').getAttribute('aria-hidden')).to.equal('true');
  });

  it('a scrolled field: the mark moves with its text', async () => {
    await mount();
    fill(`${'line\n'.repeat(30)}see @ann`);
    field.blur();
    field.focus();
    field.scrollTop = field.scrollHeight;
    await until(() => marks().length === 1, `${ON}: one mark`, 2000);
    await frame();
    const { middle } = from(marks()[0]);
    expect(middle, `${ON}: on the thirty-first line, scrolled`).to.be.closeTo(5 + 30 * 20 + 10 - field.scrollTop, 3);
  });

  it('a name chosen here stays marked when the datalist no longer has it; look none drops the marks', async () => {
    await mount();
    await sendKeys({ type: '@a' });
    await opened();
    await sendKeys({ press: 'Enter' });
    await until(() => marks().length === 1, `${ON}: the chosen name`, 2000);
    holder.querySelector('datalist').replaceChildren();
    await sendKeys({ type: 'x' });
    await frame();
    expect(marks().map((each) => each.textContent), 'still marked').to.deep.equal(['@ann']);
    holder.firstElementChild.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(holder.querySelector('[data-vera-part="marks"]')).display).to.equal('none');
    holder.firstElementChild.removeAttribute('data-vera-look');
    holder.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(holder.querySelector('[data-vera-part="marks"]')).display, `${ON}: that of a box around it is not its own`).to.equal('block');
    await sendKeys({ type: ' @' });
    holder.querySelector('datalist').innerHTML = '<option>bo</option>';
    await sendKeys({ type: 'b' });
    await opened();
    const row = () => getComputedStyle(holder.querySelector('[role="option"]')).paddingTop;
    expect(row(), `${ON}: the list has its look`).to.equal('6px');
    holder.firstElementChild.setAttribute('data-vera-look', 'none');
    expect(row(), `${ON}: CONTROL, its own look off`).to.equal('0px');
  });

  it('a one-line field: the marks go once the mention is deleted (CONTROL: drawn while it is there)', async () => {
    await mount('', '<input style="inline-size:300px;block-size:40px;font:16px monospace">');
    fill('hi @ann');
    field.blur();
    field.focus();
    const layer = () => holder.querySelector('[data-vera-part="marks"]');
    await until(() => marks().length === 1, `${ON}: CONTROL, one mark`, 2000);
    expect(layer().getClientRects().length, 'CONTROL: drawn').to.equal(1);
    field.select();
    await sendKeys({ press: 'Backspace' });
    await until(() => layer().hidden, `${ON}: hidden`, 2000);
    expect(layer().getClientRects().length, 'no box').to.equal(0);
  });

  it('the field stays the one hit: a press on a mark puts the caret in the field', async () => {
    await mount();
    fill('hi @ann');
    field.blur();
    field.focus();
    await until(() => marks().length === 1, `${ON}: one mark`, 2000);
    const box = marks()[0].getBoundingClientRect();
    expect(document.elementFromPoint(box.left + 2, (box.top + box.bottom) / 2), ON).to.equal(field);
  });
});
