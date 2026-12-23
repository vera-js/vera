/**
 * **@vera-components/meter in the engines**: the native `<meter>` drawn as an 8px pill with an inset ring; the fill in the tone
 * the value earns, by each engine's own way of drawing it; a plain gauge in the accent; and `data-vera-look="none"`.
 *
 * Firefox draws the fill by its state pseudo-classes, which set the fill property: read on the meter, as painted. Chromium and
 * WebKit draw it by `::-webkit-meter-*`, which `getComputedStyle(meter, pseudo)` does not answer (Chromium gives the meter's
 * own style, WebKit nothing), and no command here reads a pixel: there the row reads what the cascade gives the meter (the fill
 * property, for the optimum and a plain gauge) and the color each pseudo's own rule paints in, from the adopted sheet. The
 * painted pixel there is by hand. Each fill row first reads an unmarked meter, which has no fill property, as its control.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/meter/dist/development/vera-meter.js';
import { ENGINE, ON } from './engine.js';
import { rulesOf } from './rules.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
  return [...box.querySelectorAll('meter')];
};
const resolved = (value) => {
  const probe = box.appendChild(document.createElement('i'));
  probe.style.color = value;
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
};
const SUCCESS = 'var(--vera-success,light-dark(#1a7f37,#4ac26b))';
const WARNING = 'var(--vera-warning,light-dark(#8a5a00,#e3b341))';
const DANGER = 'var(--vera-danger,light-dark(#c4321c,#ff7a66))';
const ACCENT = 'var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)))';
/** One meter per region: optimum high, so .9 is good, .5 fair, .1 poor. */
const RANGED = (value) => `<meter data-vera-meter min="0" max="1" low=".3" high=".7" optimum=".9" value="${value}"></meter>`;
const WEBKIT = ['::-webkit-meter-optimum-value', '::-webkit-meter-suboptimum-value', '::-webkit-meter-even-less-good-value'];

/** The background a pseudo's own rule in the adopted sheet paints with, as written. */
const painted = (pseudo) =>
  [...document.adoptedStyleSheets].flatMap(rulesOf).find((rule) => rule.selectorText?.endsWith(pseudo))?.style.getPropertyValue('background') ?? '';
/** The fill's color, by the engine's own way: the optimum and a plain gauge paint the meter's fill property. */
const fill = (meter, which) => {
  const own = resolved(getComputedStyle(meter).getPropertyValue('--_vera-meter-fill'));
  if (ENGINE?.name === 'Firefox') return own;
  const rule = painted(WEBKIT[which]);
  return rule === 'var(--_vera-meter-fill)' ? own : resolved(rule);
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('meter', () => {
  it('an 8px pill with an inset ring, 10em wide (CONTROL: an unmarked meter is the engine\'s own)', async () => {
    const [ours, theirs] = await place(`${RANGED(0.9)}<meter value=".5"></meter>`);
    const at = ours.getBoundingClientRect();
    expect([Math.round(at.width), Math.round(at.height)], ON).to.deep.equal([160, 8]);
    expect(getComputedStyle(ours).boxShadow).to.match(/inset/);
    expect(getComputedStyle(theirs).boxShadow, 'CONTROL').to.equal('none');
  });

  it('the fill is the tone the value earns: success, warning, danger', async () => {
    const [plain] = await place('<meter min="0" max="1" low=".3" high=".7" optimum=".9" value=".9"></meter>');
    expect(getComputedStyle(plain).getPropertyValue('--_vera-meter-fill'), `${ON}: CONTROL, an unmarked meter has no fill of ours`).to.equal('');
    const [good, fair, poor] = await place(RANGED(0.9) + RANGED(0.5) + RANGED(0.1));
    expect(fill(good, 0), `${ON}: good`).to.equal(resolved(SUCCESS));
    expect(fill(fair, 1), 'fair').to.equal(resolved(WARNING));
    expect(fill(poor, 2), 'poor').to.equal(resolved(DANGER));
  });

  it('a plain gauge, with no low, high or optimum, is the accent', async () => {
    const [gauge] = await place('<meter data-vera-meter value=".8"></meter>');
    expect(fill(gauge, 0), ON).to.equal(resolved(ACCENT));
  });

  it('data-vera-look="none" drops it (CONTROL: the marked one beside it is 8px)', async () => {
    const [kept, plain] = await place(`${RANGED(0.9)}<meter data-vera-meter data-vera-look="none" value=".5"></meter>`);
    expect(Math.round(kept.getBoundingClientRect().height), `${ON}: CONTROL`).to.equal(8);
    expect(getComputedStyle(plain).boxShadow).to.equal('none');
  });
});
