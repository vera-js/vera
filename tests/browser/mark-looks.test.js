/**
 * **chip, timeline, color-swatch and error-summary in the engines: their looks.** Each on its marked nodes only, states told by
 * more than color, targets of 24px, right to left, the list's own width, and forced colors.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/chip/dist/development/vera-chip.js';
import '../../packages/components/color-swatch/dist/development/vera-color-swatch.js';
import '../../packages/components/error-summary/dist/development/vera-error-summary.js';
import '../../packages/components/timeline/dist/development/vera-timeline.js';
import { ENGINE, ON } from './engine.js';

const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  if (ENGINE?.name !== 'WebKit') await emulateMedia({ forcedColors: 'none' });
});
const place = async (markup, width = 640) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = `inline-size:${width}px;font:16px/1.25 sans-serif`;
  box.innerHTML = markup;
  made.push(box);
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  return box;
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const rect = (node) => node.getBoundingClientRect();
const press = async (node) => {
  const r = rect(node);
  await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
};
const NONE = 'data-vera-look="none"';

it('chip: the remove button is a 24px target with a drawn sign; none under look none, with no mark or on a nested button (CONTROL)', async () => {
  const chip = (attributes) => `<span ${attributes}>Design <button type="button" aria-label="Remove Design"></button></span>`;
  const box = await place(chip('data-vera-chip') + chip(`data-vera-chip ${NONE}`) + chip('') + '<span data-vera-chip>A <i><button aria-label="b"></button></i></span>');
  const [marked, none, plain, nested] = [...box.querySelectorAll('button')];
  const sign = (button) => style(button, '::before').content;
  expect([plain, none, nested].map(sign), `${ON}: CONTROL`).to.deep.equal(['none', 'none', 'none']);
  expect(sign(marked), ON).to.contain('×');
  expect(Math.min(rect(marked).width, rect(marked).height), `${ON}: the target`).to.be.at.least(24);
});

it('a filter chip: a press on its text selects it, its input is as large as the chip, and nothing moves; a key press rings it', async () => {
  const box = await place('<label data-vera-chip><input type="checkbox"> <span>Small</span></label>');
  const [label] = box.children;
  const [input, text] = label.children;
  const at = rect(label);
  expect([rect(input).width, rect(input).height].map(Math.round), `${ON}: the input covers it`).to.deep.equal([at.width, at.height].map(Math.round));
  expect(at.height, `${ON}: the target`).to.be.at.least(24);
  const edge = style(input).borderTopColor;
  expect(style(input, '::before').content, `${ON}: CONTROL, no check`).to.equal('none');
  await press(text);
  expect(input.checked, ON).to.equal(true);
  expect(style(input, '::before').content, `${ON}: the check`).to.equal('""');
  expect(style(input).borderTopColor, `${ON}: the edge`).to.not.equal(edge);
  expect(rect(label).width, `${ON}: as wide`).to.be.closeTo(at.width, 0.1);
  /** Reached by Tab, as by the keyboard: after a click Firefox rings a script's focus() only after Tab (browser ledger). */
  const before = document.createElement('button');
  label.before(before);
  before.focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === input, `${ON}: CONTROL, Tab reached the chip`).to.equal(true);
  await sendKeys({ press: 'Space' });
  expect(input.checked, `${ON}: CONTROL, the key arrived`).to.equal(false);
  expect(style(input).outlineStyle, `${ON}: the ring`).to.equal('solid');
});

it('a disabled filter chip is faded (CONTROL: an enabled one is not)', async () => {
  const box = await place('<label data-vera-chip><input type="radio" disabled> A</label><label data-vera-chip><input type="radio"> B</label>');
  expect([...box.children].map((label) => style(label).opacity), ON).to.deep.equal(['0.5', '1']);
});

const ITEMS = '<li data-vera-status="complete">A</li><li aria-current="true">B</li><li data-vera-status="error">C</li><li>D<ol><li>inner</li></ol></li>';

it('timeline: signs by state, a line from each marker but the last, and a nested list is the page\'s (CONTROL)', async () => {
  const [list, plain] = (await place(`<ol data-vera-timeline role="list">${ITEMS}</ol><ol>${ITEMS}</ol>`)).children;
  const items = [...list.children];
  const sign = (item) => style(item, '::before').content;
  expect(sign(plain.children[0]), `${ON}: CONTROL, unmarked`).to.equal('none');
  expect([sign(items[0]), style(items[0], '::before').backgroundImage.split('linear-gradient').length - 1], `${ON}: complete, two lines`).to.deep.equal(['""', 2]);
  expect(sign(items[2]), `${ON}: error`).to.contain('!');
  expect(sign(items[3]), `${ON}: to come`).to.equal('""');
  expect(style(items[1], '::before').backgroundColor, `${ON}: the current one is filled`).to.not.equal(style(items[3], '::before').backgroundColor);
  expect(items.map((item) => style(item, '::after').content !== 'none'), `${ON}: lines`).to.deep.equal([true, true, true, false]);
  expect(sign(list.querySelector('ol > li > ol > li')), `${ON}: nested`).to.equal('none');
  expect(style(list.querySelector('ol ol')).listStyleType, `${ON}: nested`).to.equal(style(plain.querySelector('ol ol')).listStyleType);
});

it('timeline: alternating sides by the list\'s own width, in both directions; one column when narrow (CONTROL)', async () => {
  for (const dir of ['ltr', 'rtl']) {
    const markup = `<ol data-vera-timeline data-vera-align="alternate" role="list" dir="${dir}">${ITEMS}</ol>`;
    const [wide] = (await place(markup, 800)).children;
    const [narrow] = (await place(markup, 400)).children;
    const centers = (list) => [...list.children].map((item) => Math.round(rect(item).left - rect(list).left));
    expect(rect(wide).width, `${ON}: ${dir}, containment keeps the width`).to.be.closeTo(800, 0.5);
    expect(centers(narrow), `${ON}: ${dir}, CONTROL, narrow`).to.deep.equal([0, 0, 0, 0]);
    expect(centers(wide), `${ON}: ${dir}, wide`).to.deep.equal(dir === 'ltr' ? [0, 400, 0, 400] : [400, 0, 400, 0]);
    /** Each marker's middle and each line's is the list's middle: an absolute box's computed insets are used pixels. */
    for (const item of [...wide.children].slice(0, 3))
      for (const pseudo of ['::before', '::after']) {
        const s = style(item, pseudo);
        expect(rect(item).left - rect(wide).left + parseFloat(s.left) + parseFloat(s.width) / 2, `${ON}: ${dir} ${pseudo}`).to.be.closeTo(400, 1);
      }
  }
});

const PAINT = 'style="--vera-color-swatch-color:rgb(1 2 3)"';

it('color-swatch: the color over a checkerboard, at least 24px, a ring when selected; look none is the page\'s (CONTROL)', async () => {
  const box = await place(
    `<button data-vera-color-swatch ${PAINT} aria-label="Ink"></button><button data-vera-color-swatch ${PAINT} aria-label="Ink" aria-pressed="true"></button>` +
      `<label data-vera-color-swatch ${PAINT}><input type="radio" checked> Ink</label><button data-vera-color-swatch ${NONE} ${PAINT} aria-label="Ink"></button>` +
      '<button data-vera-color-swatch style="--vera-color-swatch-size:4px" aria-label="Small"></button>',
  );
  const [idle, pressed, none, small] = box.querySelectorAll('button');
  const radio = box.querySelector('input');
  expect(style(none).backgroundImage, `${ON}: CONTROL`).to.equal('none');
  for (const node of [idle, pressed, radio]) {
    expect(style(node).backgroundImage, ON).to.contain('rgb(1, 2, 3)').and.to.contain('conic-gradient');
    expect(Math.round(rect(node).width), `${ON}: the size`).to.equal(32);
  }
  expect(style(idle).boxShadow, `${ON}: CONTROL, not selected`).to.equal('none');
  for (const node of [pressed, radio]) expect(style(node).boxShadow, `${ON}: selected`).to.not.equal('none');
  expect(rect(small).width, `${ON}: the floor`).to.equal(24);
});

it('color-swatch: a span that only shows a color is drawn, with no pointer (CONTROL: a button has one); timeline: a list inside an event keeps the start', async () => {
  const box = await place(`<span data-vera-color-swatch role="img" aria-label="Ink" ${PAINT}></span><button data-vera-color-swatch ${PAINT} aria-label="Ink"></button>`);
  const [span, button] = box.children;
  expect(style(span).backgroundImage, ON).to.contain('rgb(1, 2, 3)');
  expect([Math.round(rect(span).width), Math.round(rect(span).height)], ON).to.deep.equal([32, 32]);
  expect([style(span).cursor, style(button).cursor], `${ON}: CONTROL`).to.deep.equal(['auto', 'pointer']);
  const wide = await place('<ol data-vera-timeline data-vera-align="alternate" role="list"><li><p>x</p><ul><li>in</li></ul></li><li>y</li></ol>', 800);
  expect(style(wide.querySelector('p')).textAlign, `${ON}: CONTROL, the event's own text`).to.equal('end');
  expect(style(wide.querySelector('ul')).textAlign, ON).to.equal('start');
});

it('color-swatch: disabled is a line over the true color, never a fade (CONTROL: enabled has no line)', async () => {
  const box = await place(`<button data-vera-color-swatch ${PAINT} aria-label="Ink"></button><button disabled data-vera-color-swatch ${PAINT} aria-label="Ink"></button>`);
  const layers = [...box.children].map((swatch) => style(swatch).backgroundImage.split('gradient(').length - 1);
  expect(layers, ON).to.deep.equal([2, 3]);
  expect(style(box.children[1]).opacity, ON).to.equal('1');
  expect(style(box.children[1]).backgroundImage, ON).to.contain('rgb(1, 2, 3)');
});

it('color-swatch: aria-disabled is a line too, and a disabled radio\'s label takes no pointer (CONTROL: enabled, no line and a pointer)', async () => {
  const box = await place(
    `<button data-vera-color-swatch ${PAINT} aria-label="Ink"></button><button aria-disabled="true" data-vera-color-swatch ${PAINT} aria-label="Ink"></button>` +
      `<label data-vera-color-swatch ${PAINT}><input type="radio"> Ink</label><label data-vera-color-swatch ${PAINT}><input type="radio" disabled> Ink</label>`,
  );
  const [enabled, held, open, shut] = box.children;
  const layers = (swatch) => style(swatch).backgroundImage.split('gradient(').length - 1;
  expect([layers(enabled), layers(held)], ON).to.deep.equal([2, 3]);
  expect([style(open).cursor, style(shut).cursor], ON).to.deep.equal(['pointer', 'default']);
});

it('forced colors: a selected filter chip has the thicker edge, an unselected one the thin (CONTROL: forced colors are on)', async function () {
  if (ENGINE?.name === 'WebKit') return this.skip();
  const box = await place('<label data-vera-chip><input type="checkbox"> Small</label><label data-vera-chip><input type="checkbox" checked> Medium</label>');
  await emulateMedia({ forcedColors: 'active' });
  expect(matchMedia('(forced-colors:active)').matches, `${ON}: CONTROL, emulated`).to.equal(true);
  expect([...box.querySelectorAll('input')].map((input) => style(input).borderTopWidth), ON).to.deep.equal(['1px', '2px']);
});

it('forced colors: a swatch keeps its color and its ring, where a plain box loses its shadow (CONTROL); WebKit has no emulation, so it reads the rule', async () => {
  const box = await place(`<button data-vera-color-swatch ${PAINT} aria-label="Ink" aria-pressed="true"></button><p style="box-shadow:0 0 0 2px red">x</p>`);
  const [swatch, plain] = box.children;
  if (ENGINE?.name === 'WebKit') {
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText);
    expect(rules.some((text) => text.includes('forced-colors') && text.includes('data-vera-color-swatch')), ON).to.equal(true);
    return;
  }
  expect(style(plain).boxShadow, `${ON}: CONTROL, before`).to.not.equal('none');
  await emulateMedia({ forcedColors: 'active' });
  expect(matchMedia('(forced-colors:active)').matches, `${ON}: CONTROL, emulated`).to.equal(true);
  expect(style(plain).boxShadow, `${ON}: CONTROL`).to.equal('none');
  expect(style(swatch).backgroundImage, ON).to.contain('rgb(1, 2, 3)');
  expect(style(swatch).boxShadow, ON).to.not.equal('none');
});

it('error-summary: a container with hidden is hidden, one without is drawn, and look none is the page\'s (CONTROL)', async () => {
  const summary = (attributes) => `<section data-vera-error-summary ${attributes} aria-label="Problem"><ul><li><a href="#x">Enter it</a></li></ul></section>`;
  const [hidden, shown, none] = (await place(summary('hidden') + summary('') + summary(NONE))).children;
  expect(style(hidden).display, ON).to.equal('none');
  expect(style(none).borderTopStyle, `${ON}: CONTROL`).to.equal('none');
  expect(style(shown).borderTopStyle, ON).to.equal('solid');
  expect(rect(shown.querySelector('a')).height, `${ON}: the target`).to.be.at.least(24);
});

/** No row reads the engine's accessibility tree (Playwright dropped it): what the engine computed for each sign is read. */
it('every drawn sign has empty alternative text where the engine takes one, and is drawn where it does not (CONTROL: a sign with none has none)', async () => {
  const box = await place(`<span data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></span><ol data-vera-timeline role="list">${ITEMS}</ol>`);
  const signs = [...box.querySelectorAll('*')].map((node) => style(node, '::before').content).filter((content) => !['none', 'normal', '""'].includes(content));
  expect(signs.length, `${ON}: CONTROL, signs are drawn`).to.be.at.least(2);
  const plain = document.head.appendChild(document.createElement('style'));
  made.push(plain);
  plain.textContent = '.plain-sign::before{content:"x"}';
  const bare = box.appendChild(document.createElement('i'));
  bare.className = 'plain-sign';
  expect(style(bare, '::before').content, `${ON}: CONTROL`).to.equal('"x"');
  if (CSS.supports('content', '"x" / ""')) for (const sign of signs) expect(sign, ON).to.match(/ \/ ""$/);
});

it('chip, color-swatch: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<span data-vera-chip>x <button type="button" aria-label="Remove x"></button></span>', 'span'],
    ['<span data-vera-chip>x <button type="button" aria-label="Remove x"></button></span>', 'button'],
    ['<label data-vera-color-swatch><input type="radio"> x</label>', 'label'],
    ['<span data-vera-color-swatch role="img" aria-label="x"></span>', 'span'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});

it('timeline: events the page hides are not counted: the last that shows has no line, and the sides alternate (CONTROL: before)', async () => {
  const [list] = (await place(`<ol data-vera-timeline data-vera-align="alternate" role="list">${ITEMS}</ol>`, 800)).children;
  const shown = () => [...list.children].filter((item) => !item.hidden);
  const lines = () => shown().map((item) => style(item, '::after').content !== 'none');
  const sides = () => shown().map((item) => Math.round(rect(item).left - rect(list).left));
  expect([lines(), sides()], `${ON}: CONTROL`).to.deep.equal([[true, true, true, false], [0, 400, 0, 400]]);
  list.children[1].hidden = true;
  list.children[3].hidden = true;
  expect([lines(), sides()], ON).to.deep.equal([[true, false], [0, 400]]);
});
