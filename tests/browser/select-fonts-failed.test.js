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
