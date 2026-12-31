/**
 * **The tags of the components that are a look alone** (`@vera-components/badge/kit` and sixteen more) look as the marked elements do. A tag's
 * CSS is made from the mark's sheet (`scripts/component-kit-look.mjs`), and there the rules weigh something where the sheet's weigh nothing, so
 * two can change places: every computed value of a few states of each is read in both forms. CONTROLS: a rule planted on each tag is seen, and
 * a filter chip answers a press at its edge, which no computed value shows.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';
import { sendMouse } from '@web/test-runner-commands';
import { LOOK_STATES as STATES } from './kit-states.js';

wire([styles]);

const NAMES = ['avatar-group', 'badge', 'breadcrumb', 'card', 'chip', 'code', 'color-swatch', 'disclosure', 'empty-state', 'meter', 'nav', 'pagination', 'separator', 'skeleton', 'stat', 'steps', 'textarea', 'timeline'];
/** The browser's own for the element that a tag stands in place of: an `<hr>`'s clip, and a block's direction set apart. */
const OWN = /^(?:overflow|unicode-bidi)/;

const stage = document.body.appendChild(document.createElement('div'));
stage.style.cssText = 'inline-size: 700px';
/** Every value of each element in the stage but a tag that only goes around. Of one that isn't shown, that it isn't: its other values draw nothing. */
const read = (html, name, around) => {
  stage.innerHTML = html;
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = 300;
  }
  const out = [];
  for (const el of stage.querySelectorAll('*')) {
    if (around && el.localName === `vera-${name}`) continue;
    if (el.parentElement.closest('[data-unseen]')) continue;
    if (getComputedStyle(el).display === 'none') {
      el.dataset.unseen = '';
      out.push(`${el.localName} display: none`);
      continue;
    }
    for (const part of [null, '::before', '::after']) {
      const computed = getComputedStyle(el, part);
      for (const property of computed) if (!property.startsWith('--') && !OWN.test(property)) out.push(`${el.localName.replace(`vera-${name}`, 'it')}${part ?? ''} ${property}: ${computed.getPropertyValue(property)}`);
    }
  }
  return out;
};
/** What differs between a state's two forms. */
const differing = (name, [marked, tag]) => {
  /** A chip's label has no box in the tag, and `<vera-code>` has none itself. */
  const labels = name === 'chip' && marked.startsWith('<label');
  const goesAround = !labels && new RegExp(`^<vera-${name} [^>]*><(?:ul|ol|nav|button|label|details|meter|dl|textarea)\\b`).test(tag) && !tag.includes(' accordion');
  const one = read(marked, name, false).map((line) => line.replace(/^(?:hr|span)(?=::| )/, 'it'));
  let two = read(tag, name, goesAround).map((line) => line.replace(/^(?:hr|span)(?=::| )/, 'it'));
  let first = one;
  if (labels) {
    first = one.map((line) => line.replace(/^label(?=::| )/, 'it'));
    two = two.filter((line) => !/^label(?:::| )/.test(line));
  }
  const box = (line) => /^(?:div|it)(?:::| )/.test(line);
  if (name === 'code') return [first.filter((line) => !box(line)), two.filter((line) => !box(line))];
  if (tag.includes(' accordion')) return [first.map((line) => (box(line) ? line.replace(/^div/, 'it') : line)), two];
  return [first, two];
};

describe('the look-alone tags beside their marks', () => {
  before(async () => {
    for (const name of NAMES) {
      const css = await (await fetch(`/packages/components/${name}/dist/vera-${name}.css`)).text();
      const link = document.head.appendChild(document.createElement('style'));
      link.textContent = css;
      expect(link.sheet.cssRules.length, `${name}.css`).to.be.above(0);
      await import(`/packages/components/${name}/kit/vera-${name}.js`);
    }
  });
  after(() => stage.remove());

  for (const name of NAMES)
    it(`<vera-${name}>: ${STATES[name].length} states as marked, and a planted rule is seen`, () => {
      for (const state of STATES[name]) {
        const [marked, tag] = differing(name, state);
        expect(marked.length, 'values read').to.be.above(state[0].includes('<dl data-vera-stat hidden') ? 0 : 600);
        expect(tag.length, state[1]).to.equal(marked.length);
        expect(tag.filter((line, i) => line !== marked[i]).slice(0, 5), state[1]).to.deep.equal([]);
      }
      const plant = document.head.appendChild(document.createElement('style'));
      plant.textContent = `vera-${name}, vera-${name} * { letter-spacing: 3px }`;
      const [marked, tag] = differing(name, STATES[name][0]);
      plant.remove();
      expect(tag.some((line, i) => line !== marked[i]), 'the planted rule').to.equal(true);
    });

  it('a press 3 px inside the edge of a filter chip toggles it, as on a marked one', async () => {
    for (const html of STATES.chip[1].map((one) => one.replace(' checked', ''))) {
      stage.innerHTML = html;
      const box = stage.querySelector('input');
      const { left, top, height } = stage.firstElementChild.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(left + 3), Math.round(top + height / 2)] });
      expect(box.checked, html).to.equal(true);
    }
  });
});
