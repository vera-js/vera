/**
 * **A face that does not load is marked, in the three engines** (`@vera-components/select/fonts`): its preview carries
 * `data-font="failed"` and its name stays; a face that loads, and a family of the computer's, carry nothing.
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

/** A real font the test server has: Playwright's own icon font. Its name carries a hash, so the row first checks it loads. */
const GOOD = '/node_modules/playwright-core/lib/vite/traceViewer/codicon.DCmgc-ay.ttf';

let box;
let faces = [];
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  for (const face of faces) document.fonts.delete(face);
  faces = [];
  box.remove();
});

/** One select of the given families, open, and its preview spans once each has been drawn. */
const place = async (families) => {
  const select = box.appendChild(document.createElement('vera-select'));
  select.options = fontOptions(families.map((family, i) => ({ label: `Font ${i}`, value: family })));
  select.open();
  const root = select.shadowRoot;
  await until(() => root.querySelectorAll('[part="option-icon"] span').length === families.length, 'the previews', 4000);
  const previews = [...root.querySelectorAll('[part="option-icon"] span')];
  await until(() => previews.every((span) => span.style.fontFamily !== ''), 'every preview drawn', 4000);
  return previews;
};
const declare = (name, src) => {
  const face = new FontFace(name, src);
  face.loaded.catch(() => {});
  document.fonts.add(face);
  faces.push(face);
  return face;
};

it('a face whose file is not there: its preview is marked failed, and its name stays', async () => {
  const name = `Vera missing ${Math.random().toString(36).slice(2)}`;
  const face = declare(name, `url(/no-font-${name.replace(/\W/g, '')}.woff2)`);
  const [preview] = await place([`${quoteFamily(name)}, serif`]);
  await until(() => face.status === 'error', 'CONTROL: the face failed', 4000);
  await until(() => preview.getAttribute('data-font') === 'failed', 'the mark', 4000);
  expect(preview.closest('[part="option"]').textContent.includes('Font 0'), `${ON}: the name`).to.equal(true);
  expect(getComputedStyle(preview).opacity, `${ON}: dimmed`).to.equal('0.5');
  /** The page's own value, set on the select, reaches the preview inside its shadow root. */
  preview.getRootNode().host.style.setProperty('--vera-select-font-failed-opacity', '0.2');
  expect(getComputedStyle(preview).opacity, `${ON}: the page's value`).to.equal('0.2');
});

it('a face that loads, and a family of the computer: no mark', async () => {
  const name = `Vera good ${Math.random().toString(36).slice(2)}`;
  const face = declare(name, `url(${GOOD})`);
  const previews = await place([`${quoteFamily(name)}, serif`, 'serif']);
  await until(() => face.status === 'loaded', `CONTROL: the good face loaded (is ${GOOD} still there?)`, 4000);
  await frames(4);
  expect(previews.map((span) => span.getAttribute('data-font')), `${ON}`).to.deep.equal([null, null]);
});

/**
 * **Each family is judged once.** A long list draws its rows anew as it is read, so a row seen again is a new node; the
 * load runs once per family, and every node of a family judged failed is marked. The page's `fonts.load` is counted, and
 * answered as the rows need, so the rows read what the select does, not what a font file does.
 */
const counted = (answer) => {
  const real = document.fonts.load;
  const calls = [];
  document.fonts.load = function (font, text) {
    calls.push(font);
    return answer(font, text);
  };
  return { calls, restore: () => void (document.fonts.load = real) };
};

it('two rows of one family: one load, and both marked when its face fails', async () => {
  const name = `Vera twice ${Math.random().toString(36).slice(2)}`;
  const family = `${quoteFamily(name)}, serif`;
  const spy = counted(() => Promise.resolve([{ status: 'error' }]));
  try {
    const select = box.appendChild(document.createElement('vera-select'));
    select.options = fontOptions([{ label: 'One', value: 'one' }, { label: 'Two', value: 'two' }], { preview: () => family });
    select.open();
    const root = select.shadowRoot;
    await until(() => root.querySelectorAll('[part="option-icon"] span[data-font="failed"]').length === 2, 'both marked', 4000);
    expect(spy.calls.filter((font) => font.includes(name)).length, `${ON}: loads of the family`).to.equal(1);
  } finally {
    spy.restore();
  }
});

it('a family whose load rejected: a row of it drawn later is marked as it is drawn', async () => {
  const name = `Vera rejected ${Math.random().toString(36).slice(2)}`;
  const family = `${quoteFamily(name)}, serif`;
  const spy = counted(() => Promise.reject(new Error('no face')));
  try {
    const select = box.appendChild(document.createElement('vera-select'));
    const options = fontOptions(Array.from({ length: 40 }, (_, i) => ({ label: `Font ${i}`, value: `v${i}` })), { preview: () => family });
    select.options = options;
    select.open();
    const root = select.shadowRoot;
    const first = await until(() => root.querySelector('[part="option-icon"] span[data-font="failed"]'), 'CONTROL: the first row marked', 4000);
    expect(first, `${ON}: CONTROL`).to.not.equal(null);
    const list = root.querySelector('[part="list"]');
    list.scrollTop = list.scrollHeight;
    const last = await until(() => root.querySelector('[data-index="39"] [part="option-icon"] span[style*="font-family"]'), 'the last row drawn', 4000);
    /** Drawn means judged: the mark is there in the same callback that set the family, with no load of its own. */
    expect(last.getAttribute('data-font'), `${ON}: the last row`).to.equal('failed');
    expect(spy.calls.filter((font) => font.includes(name)).length, `${ON}: loads of the family`).to.equal(1);
  } finally {
    spy.restore();
  }
});
