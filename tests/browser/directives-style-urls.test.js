/**
 * **The oracle for `data-vd-style`'s URL refusal: what each engine SERIALIZES.** The directive checks only the authored
 * text (`refusesUrl`), so the authored verdict must hold for the value the engine will load from. For every value the
 * authored check lets through (near-misses included: a comment inside the name, whitespace before the parenthesis, an
 * image function in a `var()` fallback), the engine's serialized form must not refuse either, on a property that loads
 * images. CONTROL: a refused value written raw serializes to a form the check still refuses, so the serialized read
 * can see a URL at all. Through the directive too: the default writes none of the refused corpus.
 */
import { expect } from '@esm-bundle/chai';
import { refusesUrl } from '../../packages/shared-utils/dist/development/vera-shared-utils.js';
import { wireDirectives, interactions, settled } from '../../packages/directives/dist/development/vera-directives.js';
import { expressions } from '../../packages/directives/dist/development/vera-directives-expressions.js';

wireDirectives([expressions, interactions]);

const NEAR = [
  'u/**/rl(x.png)', 'url (x.png)', 'URL (x.png)', 'image-set (x.png)', 'linear-gradient(red, blue)',
  'radial-gradient(circle, red, blue)', 'var(--a, linear-gradient(red, blue))', 'none', 'inherit',
];
const REFUSED = ['url(x.png)', 'image-set("a.png" 1x)', 'var(--a, image-set("a.png" 1x))', 'u\\72l(x.png)', '\\75 rl(x.png)'];

const serialized = (value) => {
  const el = document.createElement('div');
  el.style.setProperty('background-image', value);
  return el.style.getPropertyValue('background-image');
};

describe('data-vd-style: the authored verdict holds for what the engine serializes', () => {
  it('CONTROL: a refused value written raw serializes to a form the check refuses', () => {
    let seen = 0;
    for (const value of REFUSED) {
      const out = serialized(value);
      if (out === '') continue;
      expect(refusesUrl(out), `${value} → ${out}`).to.equal(true);
      seen++;
    }
    expect(seen, 'the engine kept at least one URL value, so the serialized read can see one').to.be.greaterThan(0);
  });

  it('every value the authored check lets through serializes to one it lets through', () => {
    for (const value of NEAR) {
      expect(refusesUrl(value), `CONTROL: ${value} passes the authored check`).to.equal(false);
      expect(refusesUrl(serialized(value)), `${value} → ${serialized(value)}`).to.equal(false);
    }
  });

  it('through the directive, the default writes none of the refused corpus, and writes its control', async () => {
    const host = document.createElement('div');
    host.innerHTML = REFUSED.map((v, i) =>
      `<b id="r${i}" data-vd-state="{ v: '${v.replace(/"/g, '&quot;')}' }" data-vd-style="{ 'background-image': v, color: 'red' }"></b>`).join('');
    document.body.append(host);
    await settled();
    REFUSED.forEach((v, i) => {
      const el = host.querySelector(`#r${i}`);
      expect(el.style.color, `CONTROL: ${v}'s neighbor is written`).to.equal('red');
      expect(el.style.getPropertyValue('background-image'), `${v}: not written`).to.equal('');
    });
    host.remove();
  });
});
