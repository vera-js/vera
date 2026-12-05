/**
 * **`@vera-components/select/fonts` in the three engines**: which declared fonts a select of fonts asks for, and when. Read from each
 * `FontFace`'s own status: "unloaded" until something on the page is drawn in it.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '../../packages/components/select/dist/development/vera-select.js';
import { fontOptions, quoteFamily } from '../../packages/components/select/dist/development/vera-select-fonts.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);

const COUNT = 60;
let box;
let faces;
const place = async (trigger = '') => {
  const id = Math.random().toString(36).slice(2);
  faces = Array.from({ length: COUNT }, (_, i) => new FontFace(`Vera ${i} ${id}`, `url(/no-font-${id}-${i}.woff2)`));
  for (const face of faces) {
    face.loaded.catch(() => {});
    document.fonts.add(face);
  }
  box.innerHTML = `<vera-select>${faces.map((_, i) => `<option value='${quoteFamily(`Vera ${i} ${id}`)}, serif'>Vera ${i}</option>`).join('')}${trigger}</vera-select>`;
  const select = box.firstElementChild;
  await until(() => select.options.length === COUNT, 'the options', 4000);
  select.options = fontOptions(select.options);
  const root = select.shadowRoot;
  await until(() => root.querySelectorAll('[part="option-icon"] span').length === COUNT, 'the previews', 4000);
  return { select, root };
};
const asked = () => faces.filter(({ status }) => status !== 'unloaded').length;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  for (const face of faces) document.fonts.delete(face);
  box.remove();
});

for (const [name, trigger] of [['its own trigger', ''], ["the page's trigger", '<button slot="trigger">Font</button>']])
  it(`with ${name}: no font is asked for while it is closed, then those in sight, then the last once it is scrolled to`, async () => {
    const { select, root } = await place(trigger);
    /** An observer's first answer has come by then: a later one's, of a box in sight, is heard. */
    let heard = false;
    new IntersectionObserver(() => (heard = true)).observe(box);
    await until(() => heard, 'an observer made after ours', 4000);
    await frames(2);
    expect(asked(), `${ON}: closed`).to.equal(0);
    select.open();
    await until(() => asked() > 0, 'CONTROL: the first in sight', 4000);
    await frames(4);
    expect(asked(), `${ON}: only some`).to.be.lessThan(COUNT / 2);
    expect(faces.at(-1).status).to.equal('unloaded');
    root.querySelector('[part="option"]:last-child').scrollIntoView({ block: 'nearest' });
    await until(() => faces.at(-1).status !== 'unloaded', 'the last, in sight', 4000);
  });

it('the name is in the page\'s own font, the preview is for the eye alone, and every row has one height', async () => {
  const { select, root } = await place();
  select.open();
  await until(() => asked() > 0, 'the first in sight', 4000);
  const row = root.querySelector('[part="option"]');
  expect(getComputedStyle(row.querySelector('[part="option-label"]')).fontFamily).not.to.contain('Vera');
  expect(getComputedStyle(row.querySelector('[part="option-icon"] span')).fontFamily).to.contain('Vera 0');
  expect(row.querySelector('[part="option-icon"]').getAttribute('aria-hidden')).to.equal('true');
  const heights = new Set([...root.querySelectorAll('[part="option"]')].map((each) => Math.round(each.getBoundingClientRect().height)));
  expect([...heights], ON).to.have.length(1);
});

it('a saved stack that none has is there, is chosen, and says so', async () => {
  const { select, root } = await place();
  const value = '"Gone Sans", serif';
  select.options = fontOptions(select.options, { value });
  select.value = value;
  expect(select.value).to.equal(value);
  select.open();
  await until(() => root.querySelector('[part="option"]')?.textContent.includes('Not available here'), 'the added row', 4000);
  expect(root.querySelector('[part="option"]').getAttribute('aria-selected')).to.equal('true');
});

/**
 * A list of previews the page drops is collectable: each preview is observed until it is in sight, and one never shown must
 * not be held by its observer. Chromium alone gives forced gc (`--expose-gc`); the others skip. Most and not all: a
 * collector may be late with one, and a retention bug holds every one.
 */
it('previews of a list the page drops are collected (CONTROL: a dropped plain span is; the kept list lives)', async function () {
  if (!window.gc) this.skip();
  const collect = async () => {
    for (let i = 0; i < 5; i++) {
      window.gc();
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  };
  const options = Array.from({ length: 50 }, (_, i) => ({ value: `Font ${i}, serif`, label: `Font ${i}` }));
  const kept = fontOptions(options);
  let plain = document.createElement('span');
  const plainRef = new WeakRef(plain);
  plain = null;
  let dropped = fontOptions(options);
  const refs = dropped.map((option) => new WeakRef(option.iconAfter));
  dropped = null;
  await collect();
  expect(plainRef.deref(), `${ON}: CONTROL, the plain span`).to.equal(undefined);
  expect(kept.every((option) => option.iconAfter instanceof HTMLElement), 'the kept list').to.equal(true);
  const held = refs.filter((ref) => ref.deref() !== undefined).length;
  expect(held, `previews still held, of ${refs.length}`).to.be.below(5);
});
