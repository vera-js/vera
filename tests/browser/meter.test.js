/**
 * **@vera-components/meter in the engines**: the native `<meter>` drawn as an 8px pill with an inset ring; the fill in the tone
 * the value earns, by each engine's own way of drawing it (Chromium and WebKit through `::-webkit-meter-*`, read with
 * `getComputedStyle(meter, pseudo)`; Firefox through its state pseudo-classes, read as the fill property they set); a plain
 * gauge in the accent; and `data-vera-look="none"`. Each fill row first reads an unmarked meter as its control, so an engine
 * that cannot be read this way fails by its control's message, never passes.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/meter/dist/development/vera-meter.js';
import { ENGINE, ON } from './engine.js';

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

/** The fill's color, by the engine's own way. */
const fill = (meter, which) =>
  ENGINE?.name === 'Firefox' ? resolved(getComputedStyle(meter).getPropertyValue('--_vera-meter-fill')) : getComputedStyle(meter, WEBKIT[which]).backgroundColor;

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
    if (ENGINE?.name !== 'Firefox')
      expect(getComputedStyle(plain, WEBKIT[0]).backgroundColor, `${ON}: CONTROL, the engine's own fill is not ours`).to.not.equal(resolved(SUCCESS));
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
