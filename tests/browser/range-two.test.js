/**
 * **<vera-range> with two thumbs, in real engines**: the author's two inputs drawn on one track, which of them a real press
 * lands on, the two thumbs in one place and at either end, a drag and a key past the other, steps that differ, one disabled,
 * the form, and everything given back. The wrapper is 200 px wide and the thumb 20, so a thumb's center travels 180 px,
 * and 140 upright. A press goes to a whole pixel, half a percent of that, so values read within a few of what was aimed at.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/range';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const two = (low = 20, high = 80, { host = '', lowMore = '', highMore = '' } = {}) =>
  `<vera-range lang="en" ${host}><span data-vera-part="value"></span>` +
  `<input type="range" name="from" aria-label="Lowest" value="${low}" ${lowMore}><input type="range" name="to" aria-label="Highest" value="${high}" ${highMore}></vera-range>`;
const mount = async (markup = two()) => {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'width: 200px; font-size: 16px';
  wrap.innerHTML = markup;
  const written = wrap.innerHTML;
  document.body.append(wrap);
  made.push(wrap);
  await until(() => wrap.querySelectorAll('input[data-vera-range]').length === wrap.querySelectorAll('input').length, `${ON}: the sliders to be served`, 3000);
  const [low, high] = wrap.querySelectorAll('input');
  return { wrap, written, host: wrap.querySelector('vera-range'), low, high, values: () => [Number(low.value), Number(high.value)] };
};
const box = (el) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return [left, top, width, height];
};
/** The middle of a thumb at `share` of the track, and `off` px from it toward more. */
const at = (el, share, off = 0) => {
  const r = el.getBoundingClientRect();
  const toward = getComputedStyle(el).getPropertyValue('--_vera-range-toward').trim();
  const from = 10 + share * ((toward === 'to top' ? r.height : r.width) - 20) + off;
  if (toward === 'to top') return [Math.round(r.left + r.width / 2), Math.round(r.bottom - from)];
  return [Math.round(toward === 'to left' ? r.right - from : r.left + from), Math.round(r.top + r.height / 2)];
};
const press = (el, share) => sendMouse({ type: 'click', position: at(el, share) });
const drag = async (from, to) => {
  await sendMouse({ type: 'move', position: from });
  await sendMouse({ type: 'down' });
  try {
    await sendMouse({ type: 'move', position: to });
  } finally {
    await sendMouse({ type: 'up' });
  }
};
const near = ([low, high], [wantLow, wantHigh], why) => {
  expect(low, `${ON}: ${why}: the low end (the high reads ${high})`).to.be.closeTo(wantLow, 5);
  expect(high, `${ON}: ${why}: the high end (the low reads ${low})`).to.be.closeTo(wantHigh, 5);
};
/** Firefox now and then takes a thumb's drag back by itself: a plain range input too, 1 drag of 40 of each (159, Windows, 2026-12-23), more under load. */
const again = (row) => {
  if (ENGINE?.name === 'Firefox') row.retries(4);
};

const WAYS = {
  across: (low, high) => two(low, high),
  'right to left': (low, high) => `<div dir="rtl">${two(low, high)}</div>`,
  upright: (low, high) => two(low, high, { host: 'orientation="vertical"' }),
  'upright, right to left': (low, high) => `<div dir="rtl">${two(low, high, { host: 'orientation="vertical"' })}</div>`,
};

it('CONTROL: this engine has what the two are laid over each other with', () => {
  expect(CSS.supports('anchor-name: --a'), ON).to.equal(true);
});

for (const [way, markup] of Object.entries(WAYS)) {
  describe(way, () => {
    it('the two inputs are one box, and a press on the track moves the nearer thumb alone', async () => {
      const { low, high, host, values } = await mount(markup(20, 80));
      box(high).forEach((n, i) => expect(n, `${ON}: ${box(high)} on ${box(low)}`).to.be.closeTo(box(low)[i], 0.5));
      expect(high.offsetParent, `${ON}: placed in the element, so what clips it clips both`).to.equal(host);
      await press(low, 0.4);
      near(values(), [40, 80], 'below the middle of 20 and 80');
      await press(low, 0.7);
      near(values(), [40, 70], 'above the middle of 40 and 80');
      await press(low, 0.02);
      near(values(), [2, 70], 'before both');
      await press(low, 0.98);
      near(values(), [2, 98], 'after both');
    });

    it('two thumbs in one place: at either end the one that can move is taken from the middle of the thumb, and between them each from its side', async function () {
      again(this);
      const top = await mount(markup(100, 100));
      await drag(at(top.low, 1), at(top.low, 0.6));
      near(top.values(), [60, 100], 'both at the high end');
      top.wrap.remove();
      const bottom = await mount(markup(0, 0));
      await drag(at(bottom.low, 0), at(bottom.low, 0.4));
      near(bottom.values(), [0, 40], 'both at the low end');
      bottom.wrap.remove();
      const middle = await mount(markup(50, 50));
      await drag(at(middle.low, 0.5, -5), at(middle.low, 0.2));
      near(middle.values(), [20, 50], 'the side of less');
      middle.low.value = '50';
      middle.low.dispatchEvent(new Event('input'));
      await drag(at(middle.low, 0.5, 5), at(middle.low, 0.8));
      near(middle.values(), [50, 80], 'the side of more');
    });
  });
}

it('a thumb dragged past the other stops at it, in the event the page hears, and the change has that value', async function () {
  again(this);
  const { low, high, wrap, values } = await mount(two(20, 60));
  const seen = [];
  const changed = [];
  wrap.addEventListener('input', (event) => seen.push([event.target.name, Number(event.target.value), wrap.querySelector('span').textContent]));
  wrap.addEventListener('change', (event) => changed.push([event.target.name, event.target.value]));
  await drag(at(low, 0.2), at(low, 0.95));
  expect(values(), ON).to.deep.equal([60, 60]);
  expect(seen.length, `${ON}: CONTROL: the page heard the drag`).to.be.at.least(1);
  for (const [name, value, text] of seen) {
    expect([name, value <= 60], `${ON}: heard ${value}`).to.deep.equal(['from', true]);
    expect(text, ON).to.equal(value === 60 ? '60' : new Intl.NumberFormat('en').formatRange(value, 60));
  }
  /** WebKit's comes from the element, a task after the release. */
  await until(() => changed.length > 0, `${ON}: the change`, 2000);
  expect(changed, ON).to.deep.equal([['from', '60']]);
  low.value = '40';
  low.dispatchEvent(new Event('input'));
  await drag(at(high, 0.6), at(high, 0.05));
  expect(values(), `${ON}: the high end`).to.deep.equal([40, 40]);
});

it('the keys stop at the other thumb too, and Tab goes from one to the other', async () => {
  const { low, high, values } = await mount(two(20, 60));
  low.focus();
  await sendKeys({ press: 'End' });
  expect(values(), `${ON}: End`).to.deep.equal([60, 60]);
  await sendKeys({ press: 'ArrowRight' });
  expect(values(), `${ON}: a step past`).to.deep.equal([60, 60]);
  await sendKeys({ press: 'ArrowLeft' });
  expect(values(), `${ON}: CONTROL: a step back`).to.deep.equal([59, 60]);
  high.focus();
  await sendKeys({ press: 'Home' });
  expect(values(), `${ON}: Home`).to.deep.equal([59, 59]);
});

it('steps that differ: a thumb stops at its own last step before the other, where the engine would round it past', async () => {
  const { low, high, values } = await mount(two(0, 28, { lowMore: 'min="0" step="10"', highMore: 'min="0" step="1"' }));
  const probe = document.createElement('input');
  Object.assign(probe, { type: 'range', min: '0', step: '10', value: '28' });
  expect(probe.value, `${ON}: CONTROL: 28 is rounded past 28`).to.equal('30');
  low.focus();
  await sendKeys({ press: 'End' });
  expect(values(), ON).to.deep.equal([20, 28]);
  expect(high.value, ON).to.equal('28');
});

it('the focus ring is the thumb\'s: the input has none, and the high end has a half to show it in where both stand at the end', async () => {
  const { low, high } = await mount(two(100, 100));
  const [x, y] = at(low, 1, 5);
  expect(document.elementFromPoint(x, y) === low, `${ON}: CONTROL: the low end has the whole thumb`).to.equal(true);
  high.focus({ focusVisible: true });
  await sendKeys({ press: 'End' });
  expect(high.matches(':focus-visible'), `${ON}: CONTROL`).to.equal(true);
  expect(getComputedStyle(high).outlineStyle, ON).to.equal('none');
  expect(document.elementFromPoint(x, y) === high, `${ON}: its half is drawn`).to.equal(true);
  const back = at(low, 1, -5);
  expect(document.elementFromPoint(...back) === low, `${ON}: and the low end can still be taken`).to.equal(true);
});

it('one disabled: a press on its half does nothing, the other half works, and only the other is submitted', async () => {
  const { wrap, low, values } = await mount(`<form>${two(20, 80, { lowMore: 'disabled' })}</form>`);
  await press(low, 0.3);
  expect(values(), ON).to.deep.equal([20, 80]);
  await press(low, 0.7);
  near(values(), [20, 70], 'CONTROL: the other half');
  expect([...new FormData(wrap.querySelector('form'))].map(([name]) => name), ON).to.deep.equal(['to']);
});

it('both submit under their own names, and a reset is followed', async () => {
  const { wrap, low, values } = await mount(`<form>${two(20, 80)}</form>`);
  const form = wrap.querySelector('form');
  const text = () => wrap.querySelector('span').textContent;
  await press(low, 0.4);
  expect([...new FormData(form)], ON).to.deep.equal([['from', low.value], ['to', '80']]);
  expect(low.value, `${ON}: CONTROL: moved`).to.not.equal('20');
  form.reset();
  await until(() => text() === new Intl.NumberFormat('en').formatRange(20, 80), () => `${ON}: the reset values, and the text reads ${text()}`, 3000);
  expect(values(), ON).to.deep.equal([20, 80]);
});

it('without our look they are two sliders, one after the other, as they are once the element has gone; then the markup is as written', async () => {
  const stacked = (low, high) => high.getBoundingClientRect().top >= low.getBoundingClientRect().bottom - 1;
  const plain = await mount(two(20, 80, { host: 'data-vera-look="none"', lowMore: 'style="width: 100%"', highMore: 'style="width: 100%"' }));
  expect(stacked(plain.low, plain.high), ON).to.equal(true);
  const { wrap, written, host, low, high } = await mount(two(20, 80, { lowMore: 'style="width: 100%;"', highMore: 'style="width: 100%;"' }));
  expect(stacked(low, high), `${ON}: CONTROL: served, they are one`).to.equal(false);
  const text = host.querySelector('span');
  host.remove();
  await until(() => !low.hasAttribute('data-vera-range'), `${ON}: the release`, 3000);
  text.textContent = '';
  const bare = document.createElement('div');
  bare.append(host.cloneNode(true));
  expect(bare.innerHTML, ON).to.equal(written);
  /** The same inputs in an element nobody serves. */
  wrap.append(low, high);
  expect(stacked(low, high), `${ON}: on their own again`).to.equal(true);
});

it('an engine without anchor positioning shows two whole sliders, one after the other, and they still stop at each other (CONTROL: with it they are one)', async () => {
  const { wrap, low, high, values } = await mount(`<form>${two(20, 60, { lowMore: 'style="width: 100%"', highMore: 'style="width: 100%"' })}</form>`);
  const stacked = () => high.getBoundingClientRect().top >= low.getBoundingClientRect().bottom - 1;
  expect(stacked(), `${ON}: CONTROL`).to.equal(false);
  /** Our sheet again, its question about anchors asked for something no engine has. */
  const sheets = [...document.adoptedStyleSheets];
  const at = sheets.findIndex((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.includes('data-vera-range-pair')));
  const text = [...sheets[at].cssRules].map((rule) => rule.cssText).join('');
  const without = new CSSStyleSheet();
  without.replaceSync(text.replace(/@supports \(anchor-name:\s*--a\)/g, '@supports (anchor-name-of-none: --a)'));
  expect([...without.cssRules].some((rule) => rule.cssText.includes('anchor-name-of-none')), `${ON}: CONTROL: the question was changed`).to.equal(true);
  document.adoptedStyleSheets = sheets.map((sheet, i) => (i === at ? without : sheet));
  try {
    expect(stacked(), ON).to.equal(true);
    expect([getComputedStyle(high).position, getComputedStyle(high).clipPath, high.offsetWidth], `${ON}: whole`).to.deep.equal(['static', 'none', low.offsetWidth]);
    await press(low, 0.95);
    expect(values(), `${ON}: the low end stops at the high`).to.deep.equal([60, 60]);
    await press(high, 0.8);
    near(values(), [60, 80], 'the high end alone');
    expect([...new FormData(wrap.querySelector('form'))], ON).to.deep.equal([['from', low.value], ['to', high.value]]);
  } finally {
    document.adoptedStyleSheets = sheets;
  }
});

it('hidden hides the element, though two thumbs give it a display (CONTROL: it has one)', async () => {
  const { host } = await mount();
  expect(getComputedStyle(host).display, `${ON}: CONTROL`).to.equal('block');
  host.hidden = true;
  expect(getComputedStyle(host).display, ON).to.equal('none');
});

it('forced colors: the ring of a thumb is a system color', async function () {
  /** WebKit has no forced-colors mode. */
  if (ENGINE?.name === 'WebKit') this.skip();
  const { low } = await mount();
  const read = () => getComputedStyle(low).getPropertyValue('--_vera-range-ring').trim();
  expect(read(), `${ON}: CONTROL`).to.equal('');
  await emulateMedia({ forcedColors: 'active' });
  try {
    expect(read(), ON).to.equal('Highlight');
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});

describe('axe', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  });

  it('no violations with two thumbs; CONTROL: a second with no name is one', async () => {
    const { wrap, high } = await mount(two(20, 80, { host: 'unit="percent"' }));
    const run = async () => (await window.axe.run(wrap)).violations.map((v) => v.id);
    expect(await run(), ON).to.deep.equal([]);
    high.removeAttribute('aria-label');
    expect(await run(), `${ON}: CONTROL`).to.deep.equal(['label']);
  });
});
