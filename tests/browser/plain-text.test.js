/**
 * **The plain local-time, format-number and relative-time in the three engines**: how one added later is heard, by the start of an animation of nothing that the import
 * adopts, for there is no sheet to link. What each writes is `tests/<name>-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { adopt as adoptLocal } from '../../packages/components/local-time/dist/development/vera-local-time-plain.js';
import { adopt as adoptNumber } from '../../packages/components/format-number/dist/development/vera-format-number-plain.js';
import { adopt as adoptRelative } from '../../packages/components/relative-time/dist/development/vera-relative-time-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

const KINDS = [
  { name: 'local-time', adopt: adoptLocal, html: () => '<time lang="en-US" datetime="2026-12-02T10:00:00Z" data-vera-local-time data-vera-time-zone="Europe/Paris" data-vera-date-style="long">mine</time>', says: 'December 2, 2026' },
  { name: 'format-number', adopt: adoptNumber, html: () => '<data lang="en-US" value="0.25" data-vera-format-number data-vera-percent>mine</data>', says: '25%' },
  { name: 'relative-time', adopt: adoptRelative, html: () => `<time lang="en-US" datetime="${new Date(Date.now() - 3 * 3_600_000).toISOString()}" data-vera-relative-time>mine</time>`, says: '3 hours ago' },
];

const mount = (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  return wrap;
};
const says = (node, words) => until(() => node.textContent === words, () => `${ON}: "${words}", of "${node.textContent}"`, 4000);

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

for (const { name, adopt, html, says: words } of KINDS)
  describe(`the plain ${name}`, () => {
    it('one added, put back, swapped in, shown or marked later is written; one with no mark is not', async () => {
      const wrap = mount(`${html()}<section hidden>${html()}</section>${html()}`);
      const [first, hidden, unmarked] = wrap.querySelectorAll('time, data');
      unmarked.removeAttribute(`data-vera-${name}`);
      await says(first, words);
      expect([hidden, unmarked].map((node) => node.textContent), `${ON}: CONTROL`).to.deep.equal(['mine', 'mine']);
      wrap.querySelector('section').hidden = false;
      await says(hidden, words);
      unmarked.setAttribute(`data-vera-${name}`, '');
      await says(unmarked, words);
      const copy = first.cloneNode();
      copy.textContent = 'mine';
      first.replaceWith(copy);
      await says(copy, words);
    });

    it('in a shadow root with adopt(root) it is written (CONTROL: with no adopt, not)', async () => {
      const wrap = mount('<section></section><section></section>');
      const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
      adopt(adopted);
      adopt(adopted);
      for (const root of [bare, adopted]) root.innerHTML = `<p>${html()}</p>`;
      await says(adopted.querySelector('time, data'), words);
      expect(bare.querySelector('time, data').textContent, `${ON}: CONTROL`).to.equal('mine');
    });
  });
