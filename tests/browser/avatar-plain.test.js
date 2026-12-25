/**
 * **The plain avatar in the three engines**: its look held to the tag's, a picture that really loads and one that really fails, its size before any script, and how one added later is
 * heard. What it writes is `tests/avatar-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/avatar/dist/development/vera-avatar.js';
import { adopt } from '../../packages/components/avatar/dist/development/vera-avatar-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/avatar/dist/vera-avatar.css', import.meta.url).href}">`;
const linked = (into) => {
  into.insertAdjacentHTML?.('beforeend', LINK) ?? (into.innerHTML += LINK);
  return new Promise((resolve, reject) => {
    into.lastElementChild.addEventListener('load', resolve);
    into.lastElementChild.addEventListener('error', reject);
  });
};
await linked(document.head);

const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="100%" height="100%" fill="#0a0"/></svg>')}`;
const BROKEN = 'data:image/png;base64,broken';
const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const fallbackOf = (box) => box.querySelector('[data-vera-avatar-fallback]');
const looks = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');
const BOX = ['display', 'position', 'width', 'height', 'verticalAlign'];
const DRAWN = ['position', 'width', 'height', 'borderRadius', 'backgroundColor', 'color', 'fontSize', 'fontWeight', 'textTransform'];
const DOT = ['position', 'width', 'height', 'right', 'bottom', 'backgroundImage', 'backgroundColor', 'borderRadius'];

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

describe('the plain avatar', () => {
  it('looks as the tag does, in each size and shape, with a status', async () => {
    const seen = new Set();
    for (const [tag, plain] of [['', '=""'], ['scale="sm"', '="sm"'], ['scale="lg" shape="square"', '="lg" data-vera-shape="square"'], ['shape="rounded"', ' data-vera-shape="rounded"']]) {
      const status = '<i data-vera-part="status" data-vera-status="away">Away</i>';
      const [theirs, ours] = (await mount(`<vera-avatar name="Ada Lovelace" ${tag}>${status.replace('data-vera-status', 'data-status')}</vera-avatar><span data-vera-avatar${plain} data-vera-name="Ada Lovelace">${status}</span>`)).children;
      await until(() => fallbackOf(ours) && fallbackOf(theirs), `${ON}: both are drawn`, 4000);
      expect(looks(ours, BOX), `${ON}: ${tag}`).to.equal(looks(theirs, BOX));
      expect(looks(fallbackOf(ours), DRAWN), `${ON}: ${tag}`).to.equal(looks(fallbackOf(theirs), DRAWN));
      expect(looks(ours.querySelector('i'), DOT), `${ON}: ${tag}`).to.equal(looks(theirs.querySelector('i'), DOT));
      seen.add(looks(fallbackOf(ours), DRAWN));
    }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(4);
  });

  it('a picture has its size and crop with no script, in a root nobody adopted; adopted, one that fails has its initials (CONTROL)', async () => {
    const [bare, adopted] = [...(await mount('<section></section><section></section>')).children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) {
      root.innerHTML = '<p></p>';
      await linked(root);
    }
    adopt(adopted);
    adopt(adopted);
    for (const root of [bare, adopted]) root.querySelector('p').innerHTML = `<span data-vera-avatar style="font-size:20px"><img src="${PICTURE}" alt="Ada Lovelace"></span><span data-vera-avatar><img src="${BROKEN}" alt="Ada Lovelace"></span>`;
    const { width, height } = bare.querySelector('img').getBoundingClientRect();
    expect([width, height, getComputedStyle(bare.querySelector('img')).objectFit], ON).to.deep.equal([50, 50, 'cover']);
    const [good, bad] = adopted.querySelectorAll('span[data-vera-avatar]');
    await until(() => fallbackOf(bad)?.textContent === 'AL', `${ON}: the initials`, 4000);
    await until(() => good.querySelector('img').getAttribute('data-vera-avatar') === 'loaded', `${ON}: loaded`, 4000);
    expect([getComputedStyle(bad.querySelector('img')).opacity, fallbackOf(good), fallbackOf(bare)], `${ON}: CONTROL`).to.deep.equal(['0', null, null]);
  });

  it('one shown or marked later is served (CONTROL: not before)', async () => {
    const wrap = await mount('<section hidden><span data-vera-avatar data-vera-name="Ada Lovelace"></span></section><span data-vera-name="Alan Turing"></span>');
    const [hidden, unmarked] = wrap.querySelectorAll('span');
    expect([fallbackOf(hidden), fallbackOf(unmarked)], `${ON}: CONTROL`).to.deep.equal([null, null]);
    wrap.firstChild.hidden = false;
    unmarked.setAttribute('data-vera-avatar', '');
    await until(() => fallbackOf(hidden)?.textContent === 'AL' && fallbackOf(unmarked)?.textContent === 'AT', `${ON}: both are drawn`, 4000);
  });
});
