/** **@vera-components/image in the engines:** real loads and failures, before the script's `adopt` and after it. */
import { expect } from '@esm-bundle/chai';
import { adopt } from '../../packages/components/image/dist/development/vera-image.js';
import { failedLoad, until } from './until.js';

const svg = (size) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 9 9"><circle r="2"/></svg>`)}`;
const GOOD = svg('width="9" height="9"');
const SIZELESS = svg('');
const BAD = 'data:image/png;base64,AAAA';
const markup = (src, fallback = '<i data-vera-part="fallback" aria-hidden="true" hidden>None</i>') =>
  `<span data-vera-image style="--vera-image-placeholder:linear-gradient(red,red)"><img alt="A" width="40" height="40" src="${src}">${fallback}</span>`;

let box;
const place = (html, root = box) => {
  root.innerHTML = html;
  const wrap = root.querySelector('[data-vera-image]');
  return { wrap, img: wrap.querySelector('img'), fallback: wrap.querySelector('[data-vera-part="fallback"]'), state: () => wrap.getAttribute('data-vera-image') };
};
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

it('the placeholder is behind a loading image and gone behind a loaded one', async () => {
  const { wrap, state } = place(markup(GOOD));
  expect(getComputedStyle(wrap).backgroundImage, 'CONTROL: there while it loads').to.contain('gradient');
  await until(() => state() === 'loaded', 'the load', 3000);
  expect(getComputedStyle(wrap).backgroundImage).to.equal('none');
});

it('a failed image shows the fallback and keeps its name; a source that loads takes it away', async () => {
  const { img, fallback, state } = place(markup(BAD));
  expect(getComputedStyle(fallback).display, 'CONTROL: hidden at first').to.equal('none');
  await until(() => state() === 'failed', 'the failure', 3000);
  expect(getComputedStyle(fallback).display).to.equal('grid');
  expect(getComputedStyle(img).opacity).to.equal('0');
  expect([img.alt, img.hidden, getComputedStyle(img).visibility]).to.deep.equal(['A', false, 'visible']);
  img.src = GOOD;
  await until(() => state() === 'loaded', 'the new source', 3000);
  expect(getComputedStyle(fallback).display).to.equal('none');
  expect(getComputedStyle(img).opacity).to.equal('1');
});

it('with no fallback a failed image is left in sight', async () => {
  const { img, state } = place(markup(BAD, ''));
  await until(() => state() === 'failed', 'the failure', 3000);
  expect(getComputedStyle(img).opacity).to.equal('1');
});

it('an SVG with no size has loaded, not failed', async () => {
  const { state } = place(markup(SIZELESS));
  await until(() => state() !== '', 'an end', 3000);
  expect(state()).to.equal('loaded');
});

it('images that ended before adopt are read by it: loaded, failed, and an SVG with no size (CONTROL: none was before)', async () => {
  const root = box.attachShadow({ mode: 'open' });
  const holder = root.appendChild(document.createElement('div'));
  let ended = 0;
  for (const type of ['load', 'error']) holder.addEventListener(type, () => ended++, true);
  holder.innerHTML = [GOOD, BAD, SIZELESS].map((src) => markup(src)).join('');
  const wraps = [...root.querySelectorAll('[data-vera-image]')];
  await until(() => ended === 3, 'the events of all three', 3000);
  const states = () => wraps.map((wrap) => wrap.getAttribute('data-vera-image'));
  expect(states(), 'CONTROL').to.deep.equal(['', '', '']);
  adopt(root);
  await until(() => !states().includes(''), 'all three to be read', 3000);
  expect(states()).to.deep.equal(['loaded', 'failed', 'loaded']);
});

it('an image inside the fallback is not the picture, and look none drops the look only', async () => {
  const { wrap, fallback, state } = place(markup(BAD, `<i data-vera-part="fallback" hidden><img alt="" src="${GOOD}"></i>`));
  await until(() => state() === 'failed', 'the failure', 3000);
  await until(() => fallback.querySelector('img').complete, 'the inner image', 3000);
  /** One more, asked for after it has ended: by its event the inner one's has been. */
  const later = fallback.appendChild(document.createElement('img'));
  let events = 0;
  later.addEventListener('load', () => events++);
  later.src = GOOD;
  await until(() => events === 1, 'a later image\'s event', 3000);
  expect(state()).to.equal('failed');
  expect(getComputedStyle(fallback.querySelector('img')).opacity, 'in sight').to.equal('1');
  expect(getComputedStyle(wrap).position, 'CONTROL').to.equal('relative');
  wrap.setAttribute('data-vera-look', 'none');
  expect(getComputedStyle(wrap).position).to.equal('static');
  expect(fallback.hidden).to.equal(false);
});

it('a lazy image nobody has reached has no state at adopt (CONTROL: scrolled to, it loads)', async () => {
  const root = box.attachShadow({ mode: 'open' });
  const holder = root.appendChild(document.createElement('div'));
  holder.style.cssText = 'padding-top:20000px';
  const lazy = new URL('/node_modules/axe-core/package.json', location.href).href;
  holder.innerHTML = `<span data-vera-image><img loading="lazy" alt="A" width="40" height="40" src="${lazy}"></span>`;
  const wrap = holder.firstElementChild;
  adopt(root);
  await failedLoad();
  expect(wrap.getAttribute('data-vera-image')).to.equal('');
  wrap.scrollIntoView();
  await until(() => wrap.getAttribute('data-vera-image') === 'failed', 'CONTROL: it was asked for (it is no image)', 3000);
  scrollTo(0, 0);
});

it('a link round the picture keeps its focus ring, and what the page hides stays hidden, but not until found', () => {
  const { wrap } = place(markup(GOOD));
  expect(getComputedStyle(wrap).overflow, 'nothing clips a ring').to.equal('visible');
  expect(getComputedStyle(wrap).display, 'CONTROL').to.equal('inline-block');
  wrap.setAttribute('hidden', 'until-found');
  expect(getComputedStyle(wrap).display).to.not.equal('none');
  wrap.hidden = true;
  expect(getComputedStyle(wrap).display).to.equal('none');
});
