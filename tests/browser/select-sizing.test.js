/**
 * **`<vera-select sizing="options">` in the three engines**: as wide as its longest choice whatever is chosen, in a shadow root and in the page, with a clear
 * button and with pills, with new options, and never past the page's `max-inline-size`.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer, styles]);
await import('@vera-components/select');

const LONG = 'The longest of the choices here';
const OPTIONS = ['One', LONG, 'Two', 'A middling one'].map((label) => ({ label, value: label }));
let holder;
beforeEach(() => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.cssText = 'inline-size: 700px; font: 16px sans-serif';
});
afterEach(() => holder.remove());
const part = (select, name) => (select.shadowRoot ?? select).querySelector(`[part="${name}"]`);
const widthOf = (node) => node.getBoundingClientRect().width;
const make = async (attributes, options = OPTIONS) => {
  holder.innerHTML = `<vera-select aria-label="x" ${attributes}></vera-select>`;
  const select = holder.firstElementChild;
  select.options = options;
  await until(() => part(select, 'trigger') !== null && part(select, 'option') !== null, `${ON}: the select to be drawn`, 4000);
  return select;
};
const choose = async (select, value) => {
  const before = part(select, 'value').textContent;
  select.value = value;
  await until(() => part(select, 'value').textContent !== before, `${ON}: the choice to be drawn`, 4000);
};
/** The text's own width, in the select's font. */
const textWidth = (text) => {
  const node = holder.appendChild(document.createElement('span'));
  node.style.whiteSpace = 'pre';
  node.textContent = text;
  const width = widthOf(node);
  node.remove();
  return width;
};

for (const light of ['', 'light'])
  it(`it is as wide as its longest choice, whatever is chosen ${light}`, async () => {
    const plain = await make(light);
    expect(widthOf(plain), `${ON}: CONTROL, without it the width of its place`).to.equal(700);
    const select = await make(`sizing="options" ${light}`);
    const width = widthOf(select);
    /** 10 and 28 of padding and the two edges. */
    expect(Math.abs(width - (textWidth(LONG) + 40)), `${ON}: ${width}`).to.be.below(2);
    const height = widthOf(select) && select.getBoundingClientRect().height;
    for (const value of ['One', LONG, 'Two']) {
      await choose(select, value);
      expect([widthOf(select), select.getBoundingClientRect().height], `${ON}: ${value}`).to.deep.equal([width, height]);
    }
    /** Nothing of the unseen text takes a press or is read. */
    expect(part(select, 'trigger').textContent.trim(), ON).to.equal('Two');
    select.options = OPTIONS.filter(({ label }) => label !== LONG);
    await until(() => widthOf(select) < width - 20, `${ON}: the width to follow the options`, 4000);
    select.style.maxInlineSize = '90px';
    expect(widthOf(select), `${ON}: the page's limit`).to.equal(90);
    expect(widthOf(part(select, 'trigger')), ON).to.equal(90);
  });

it('a clear button that comes with a choice does not widen it', async () => {
  const select = await make('sizing="options" clearable');
  const width = widthOf(select);
  await choose(select, LONG);
  await until(() => part(select, 'clear') !== null, `${ON}: the clear button`, 4000);
  expect(widthOf(select), ON).to.equal(width);
  const clear = part(select, 'clear').getBoundingClientRect();
  const value = part(select, 'value').getBoundingClientRect();
  expect(clear.left >= value.right - 0.5 && clear.right <= part(select, 'trigger').getBoundingClientRect().right, `${ON}: beside the value`).to.equal(true);
});

it('with multi the pills wrap inside it, and the longest one fits a line', async () => {
  const select = await make('sizing="options" multi');
  const width = widthOf(select);
  await choose(select, [LONG]);
  const one = part(select, 'pill').getBoundingClientRect();
  const box = part(select, 'value').getBoundingClientRect();
  expect([widthOf(select) === width, one.right <= box.right + 0.5, one.height < 40], `${ON}: ${one.right} ${box.right} ${one.height}`).to.deep.equal([true, true, true]);
  await choose(select, OPTIONS.map(({ value }) => value));
  expect(widthOf(select), ON).to.equal(width);
  expect(part(select, 'value').getBoundingClientRect().height, `${ON}: more than one line`).to.be.greaterThan(one.height * 2);
});

it('the placeholder counts', async () => {
  const words = 'A placeholder longer than each of the choices';
  const select = await make(`sizing="options" placeholder="${words}"`);
  const width = widthOf(select);
  expect(width, ON).to.be.at.least(textWidth(words));
  await choose(select, 'One');
  expect(widthOf(select), ON).to.equal(width);
});
