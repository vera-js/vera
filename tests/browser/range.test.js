/**
 * **<vera-range> in the three engines, with `@verajs/styles` not wired: what jsdom cannot answer.** A real press and real
 * keys, whose value the fill and the text have in the same event; upright and right to left, by which way the value grows;
 * the engine's own correction of the value when its limits or step change; submit and reset; the look, by what the engine
 * computed for the input and, for the pseudo-elements (which `getComputedStyle` does not read on every engine), by the
 * rules the engine kept; forced colors; the page's own rule winning; contrast; a shadow root; the slider with scripts
 * blocked; axe. That the fill ends under the thumb's middle is a reviewer's look, not a row. Correctness only, headless.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/range/dist/development/vera-range.js';
import { defineAs } from '../../packages/components/range/dist/development/vera-range-element.js';
import { ENGINE, ON } from './engine.js';
import { rulesOf } from './rules.js';
import { until } from './until.js';

wire([renderer]);
defineAs('my-range');

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'width: 200px; font-size: 16px';
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const style = (el) => getComputedStyle(el);
const slider = (more = ' value="50"') => `<input type="range" aria-label="Volume"${more}>`;
const VALUE = '<span data-vera-part="value"></span>';
/** A real press at a share of the element's box, from its left and its top. */
const press = async (el, x, y) => {
  const r = el.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(r.left + r.width * x), Math.round(r.top + r.height * y)] });
};
const to = (el) => Number(el.style.getPropertyValue('--_vera-range-to'));
const rules = () => {
  const sheet = document.adoptedStyleSheets.find((s) => rulesOf(s).some((r) => r.selectorText?.includes('data-vera-range')));
  expect(sheet, `${ON}: CONTROL: the look is adopted into the document`).to.not.equal(undefined);
  return rulesOf(sheet);
};

describe('following the slider', () => {
  it('a press on the track and an arrow key are the engine\'s, and the fill and the text have the value in its own input event', async () => {
    const wrap = await mount(`<vera-range lang="en">${VALUE}${slider(' value="0"')}</vera-range>`);
    const control = wrap.querySelector('input');
    const seen = [];
    control.addEventListener('input', () => seen.push([control.value, wrap.querySelector('span').textContent, to(control) * 100]));
    await press(control, 0.75, 0.5);
    const pressed = Number(control.value);
    expect(pressed, `${ON}: CONTROL: the press moved it near 75`).to.be.within(65, 90);
    control.focus();
    await sendKeys({ press: 'ArrowRight' });
    expect(Number(control.value), `${ON}: CONTROL: the key moved it`).to.equal(pressed + 1);
    expect(seen.length, ON).to.be.at.least(2);
    for (const [value, text, share] of seen) {
      expect(text, ON).to.equal(value);
      expect(share, ON).to.be.closeTo(Number(value), 1e-9);
    }
    wrap.remove();
  });

  it('a limit or a step that changes corrects the value with no event, and the fill and the text follow; a property write alone is not followed', async () => {
    const wrap = await mount(`<vera-range lang="en">${VALUE}${slider(' value="90"')}</vera-range>`);
    const control = wrap.querySelector('input');
    const read = () => [control.value, wrap.querySelector('span').textContent, to(control)];
    control.max = '50';
    await Promise.resolve();
    expect(read(), `${ON}: max`).to.deep.equal(['50', '50', 1]);
    control.max = '100';
    /** Written, so no engine goes back to the attribute's 90, as WebKit 27 does for a value that only a limit has moved. */
    control.value = '50';
    control.min = '60';
    await Promise.resolve();
    expect(control.value, `${ON}: CONTROL: the engine moved it to the new min`).to.equal('60');
    expect(read().slice(0, 2), `${ON}: min`).to.deep.equal(['60', '60']);
    control.min = '0';
    /** Its own change is read first, or that read would mend the text. */
    await Promise.resolve();
    /** Chromium 159 left a value the new step no longer fits where it was, so the text is spoiled first: only a read after the step puts it right. */
    wrap.querySelector('span').firstChild.data = 'spoiled';
    await Promise.resolve();
    expect(read()[1], `${ON}: CONTROL: nothing else reads it again`).to.equal('spoiled');
    control.step = '40';
    await Promise.resolve();
    expect(read(), `${ON}: step`).to.deep.equal([control.value, control.value, Number(control.value) / 100]);
    const before = wrap.querySelector('span').textContent;
    control.value = '0';
    await Promise.resolve();
    expect(wrap.querySelector('span').textContent, `${ON}: the documented limit`).to.equal(before);
    control.dispatchEvent(new Event('input'));
    expect(read(), `${ON}: said`).to.deep.equal(['0', '0', 0]);
    wrap.remove();
  });

  it('it submits under its own name, a reset is followed, and a disabled fieldset disables it', async () => {
    const wrap = await mount(`<form><fieldset><vera-range lang="en">${VALUE}${slider(' name="volume" value="30"')}</vera-range></fieldset></form>`);
    const form = wrap.querySelector('form');
    const control = wrap.querySelector('input');
    control.focus();
    await sendKeys({ press: 'End' });
    expect([...new FormData(form)], ON).to.deep.equal([['volume', '100']]);
    expect(to(control), `${ON}: CONTROL: the fill moved`).to.equal(1);
    form.reset();
    await until(() => to(control) === 0.3 && wrap.querySelector('span').textContent === '30', 'the reset value', 3000);
    wrap.querySelector('fieldset').disabled = true;
    expect([...new FormData(form)], ON).to.deep.equal([]);
    expect(style(control).opacity, ON).to.equal('0.5');
    wrap.remove();
  });
});

describe('which way is more', () => {
  it('across, right to left, and upright in both: where a press near an end lands, the arrows, and the side the fill is drawn toward', async () => {
    const wrap = await mount(
      `<vera-range>${slider()}</vera-range><div dir="rtl"><vera-range>${slider()}</vera-range></div>` +
        `<vera-range orientation="vertical">${slider()}</vera-range><div dir="rtl"><vera-range orientation="vertical">${slider()}</vera-range></div>`,
    );
    const controls = [...wrap.querySelectorAll('input')];
    expect(controls.map((el) => style(el).getPropertyValue('--_vera-range-toward').trim()), ON).to.deep.equal(['to right', 'to left', 'to top', 'to top']);
    const [across, , upright] = controls;
    expect([across.offsetWidth, across.offsetHeight], `${ON}: across`).to.deep.equal([200, 24]);
    expect([upright.offsetWidth, upright.offsetHeight], `${ON}: upright`).to.deep.equal([24, 160]);
    /** A press near the right end of the first two, and near the top of the last two. */
    const landed = [];
    for (const [i, el] of controls.entries()) {
      await (i < 2 ? press(el, 0.9, 0.5) : press(el, 0.5, 0.1));
      landed.push(Number(el.value) > 50 ? 'more' : 'less');
    }
    expect(landed, ON).to.deep.equal(['more', 'less', 'more', 'more']);
    const stepped = [];
    for (const el of controls) {
      el.value = '50';
      el.focus();
      await sendKeys({ press: 'ArrowUp' });
      stepped.push(el.value);
    }
    expect(stepped, `${ON}: up is more`).to.deep.equal(['51', '51', '51', '51']);
    wrap.remove();
  });
});

describe('the look', () => {
  it("the input is drawn at the scale or token given, at least 24px of target; CONTROL: an unserved one keeps the engine's own", async () => {
    const wrap = await mount(
      `<vera-range>${slider()}</vera-range><vera-range scale="lg">${slider()}</vera-range><vera-range style="--vera-range-size: 40px">${slider()}</vera-range><my-range>${slider()}</my-range>${slider()}`,
    );
    const boxes = [...wrap.querySelectorAll('input')].map((el) => [style(el).appearance, el.offsetWidth, el.offsetHeight]);
    expect(boxes.slice(0, 4), ON).to.deep.equal([['none', 200, 24], ['none', 200, 24], ['none', 200, 40], ['none', 200, 24]]);
    expect(boxes[4][0], `${ON}: CONTROL`).to.not.equal('none');
    wrap.remove();
  });

  it('the engine kept the rule for its own track and thumb: the fill on the one, the tone on the other', () => {
    const [track, thumb] = ENGINE?.name === 'Firefox' ? ['::-moz-range-track', '::-moz-range-thumb'] : ['::-webkit-slider-runnable-track', '::-webkit-slider-thumb'];
    const kept = (name) => rules().filter((rule) => rule.selectorText?.includes(name)).map((rule) => rule.cssText);
    expect(kept(track).length, `${ON}: ${track}`).to.equal(1);
    expect(kept(track)[0], ON).to.include('linear-gradient').and.to.include('--_vera-range-from').and.to.include('--_vera-range-to');
    expect(kept(thumb).length, `${ON}: ${thumb}`).to.equal(1);
    expect(kept(thumb)[0], ON).to.include('--_vera-range-tone');
  });

  it("the ticks are drawn behind the track from the datalist's options; CONTROL: without one the paint has no tick's color", async () => {
    const list = '<datalist id="ticks"><option value="0"></option><option value="50"></option></datalist>';
    const wrap = await mount(`<vera-range style="--vera-border-control: rgb(1, 2, 3)">${slider(' list="ticks"')}${list}</vera-range><vera-range style="--vera-border-control: rgb(1, 2, 3)">${slider()}</vera-range>`);
    const [ticked, plain] = [...wrap.querySelectorAll('input')].map((el) => style(el).backgroundImage.split('rgb(1, 2, 3)').length - 1);
    expect(ticked, `${ON}: two ticks, two edges each`).to.be.within(2, 4);
    expect(plain, ON).to.equal(0);
    wrap.remove();
  });

  it('on paper the slider is painted (CONTROL: an unserved one asks for nothing)', async () => {
    const wrap = await mount(`<vera-range>${slider()}</vera-range>${slider()}`);
    const printed = (s) => s.printColorAdjust || s.webkitPrintColorAdjust;
    expect([...wrap.querySelectorAll('input')].map((el) => printed(style(el))), ON).to.deep.equal(['exact', 'economy']);
    wrap.remove();
  });

  it('the focus ring is on the slider for the keyboard, and nothing moves by itself', async () => {
    const wrap = await mount(`<button>before</button><vera-range>${slider()}</vera-range>`);
    const control = wrap.querySelector('input');
    expect(style(control).outlineStyle, `${ON}: CONTROL: none at rest`).to.equal('none');
    control.focus({ focusVisible: true });
    await sendKeys({ press: 'ArrowRight' });
    expect([style(control).outlineStyle, style(control).outlineWidth], ON).to.deep.equal(['solid', '2px']);
    expect([style(control).transitionDuration, style(control).animationName], ON).to.deep.equal(['0s', 'none']);
    expect(rules().some((rule) => /transition|animation/.test(rule.cssText)), `${ON}: no rule animates`).to.equal(false);
    wrap.remove();
  });

  it('the fill is at least 3:1 on the track, and the edge on the page, in both schemes', async () => {
    const wrap = await mount(`<vera-range>${slider()}</vera-range><vera-range variant="neutral">${slider()}</vera-range>`);
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const luminance = (color) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      expect(a, `${ON}: CONTROL: ${color} is opaque`).to.equal(255);
      const line = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * line(r) + 0.7152 * line(g) + 0.0722 * line(b);
    };
    const contrast = (a, b) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(contrast('#fff', '#000'), `${ON}: CONTROL: the arithmetic`).to.be.closeTo(21, 0.01);
    for (const scheme of ['light', 'dark']) {
      wrap.style.colorScheme = scheme;
      for (const el of wrap.querySelectorAll('input')) {
        /** A private property's color, resolved by the input's own `outline-color`, which nothing here paints. */
        const resolve = (name) => {
          el.style.outlineColor = `var(--_vera-range-${name})`;
          const color = style(el).outlineColor;
          el.style.outlineColor = '';
          return color;
        };
        expect(contrast(resolve('tone'), resolve('track')), `${ON}: ${scheme}: the fill`).to.be.at.least(3);
        expect(contrast(resolve('tone'), resolve('face')), `${ON}: ${scheme}: the thumb's ring`).to.be.at.least(3);
        expect(contrast(resolve('edge'), scheme === 'light' ? '#fff' : '#0c0c10'), `${ON}: ${scheme}: the edge`).to.be.at.least(3);
      }
    }
    wrap.remove();
  });

  it("a page's own rule wins, whatever its order, and data-vera-look=\"none\" leaves the engine's slider", async () => {
    const page = document.createElement('style');
    page.textContent = 'input { block-size: 60px; }';
    document.head.append(page);
    const wrap = await mount(`<vera-range>${slider()}</vera-range><vera-range data-vera-look="none">${slider()}</vera-range>`);
    const [ours, none] = wrap.querySelectorAll('input');
    expect(ours.offsetHeight, ON).to.equal(60);
    expect(style(ours).appearance, `${ON}: CONTROL: the rest of the look holds`).to.equal('none');
    expect(style(none).appearance, ON).to.not.equal('none');
    page.remove();
    wrap.remove();
  });

  it("the value text keeps its digits one width; another component's value part gets nothing", async () => {
    const wrap = await mount(`<vera-range>${VALUE}${slider()}</vera-range><div>${VALUE}</div>`);
    expect([...wrap.querySelectorAll('span')].map((el) => style(el).fontVariantNumeric), ON).to.deep.equal(['tabular-nums', 'normal']);
    wrap.remove();
  });

  it('forced colors: the slider keeps its own drawing, in system colors', async () => {
    const wrap = await mount(`<vera-range>${slider()}</vera-range>`);
    const control = wrap.querySelector('input');
    const read = () => ['tone', 'track', 'edge', 'face'].map((name) => style(control).getPropertyValue(`--_vera-range-${name}`).trim());
    const SYSTEM = ['Highlight', 'Canvas', 'CanvasText', 'ButtonFace'];
    if (ENGINE?.name !== 'WebKit') {
      expect(read(), `${ON}: CONTROL: the tokens before`).to.not.deep.equal(SYSTEM);
      await emulateMedia({ forcedColors: 'active' });
      try {
        expect(matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL: emulated`).to.equal(true);
        expect(style(control).forcedColorAdjust, ON).to.equal('none');
        expect(read(), ON).to.deep.equal(SYSTEM);
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    } else {
      /** WebKit has no forced-colors mode, so there the rule is read as the engine parsed it. */
      const forced = rules().find((rule) => rule.conditionText?.includes('forced-colors'));
      expect(forced.cssRules[0].style.getPropertyValue('--_vera-range-tone').trim(), ON).to.equal('Highlight');
    }
    wrap.remove();
  });

  it("follows the element into a user's shadow root, its datalist found there", async () => {
    const wrap = await mount('');
    const root = wrap.attachShadow({ mode: 'open' });
    root.innerHTML = `<vera-range>${slider(' list="l"')}<datalist id="l"><option value="50"></option></datalist></vera-range>${slider()}`;
    flush();
    await Promise.resolve();
    const [served, bare] = root.querySelectorAll('input');
    expect(style(served).appearance, ON).to.equal('none');
    expect(served.style.getPropertyValue('--_vera-range-ticks'), ON).to.not.equal('');
    expect(style(bare).appearance, `${ON}: CONTROL: an unserved one`).to.not.equal('none');
    wrap.remove();
  });
});

describe('before the script runs', () => {
  /** The same markup and module in a frame with scripts blocked, and one without the sandbox, where they run. */
  const framed = async (sandbox) => {
    const frame = document.createElement('iframe');
    if (sandbox !== null) frame.setAttribute('sandbox', sandbox);
    frame.srcdoc =
      '<form><vera-range><label for="r">Volume</label> <span data-vera-part="value">40</span> <input type="range" id="r" name="volume" value="40"></vera-range></form>' +
      "<script type=\"module\">import { wire } from '/packages/core/dist/development/vera.js';" +
      "import { renderer } from '/packages/renderer/dist/development/vera-renderer.js';" +
      "wire([renderer]); await import('/packages/components/range/dist/development/vera-range.js'); document.body.dataset.ran = '';</script>";
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;
    return frame;
  };

  it("with scripts blocked the author's slider is the engine's own, with its value, label, served text and form value", async () => {
    const control = await framed(null);
    await until(() => control.contentDocument.querySelector('input').hasAttribute('data-vera-range'), 'CONTROL: the script to serve the slider without the sandbox', 5000);
    control.remove();
    const frame = await framed('allow-same-origin');
    const doc = frame.contentDocument;
    const input = doc.querySelector('input');
    expect(doc.body.dataset.ran, `${ON}: the script did not run`).to.equal(undefined);
    expect([input.value, input.labels[0].textContent, doc.querySelector('span').textContent, new FormData(doc.querySelector('form')).get('volume')], ON).to.deep.equal(['40', 'Volume', '40', '40']);
    expect(input.offsetWidth, `${ON}: it is drawn`).to.be.above(0);
    frame.remove();
  });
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

  it('no violations over the states; CONTROL: the same slider with no name is one', async () => {
    const wrap = await mount(
      `<vera-range unit="percent">${VALUE}${slider()}</vera-range><vera-range orientation="vertical" origin="50">${slider()}</vera-range>` +
        `<vera-range><label for="axe-r">Size</label><output aria-live="off" data-vera-part="value"></output><input type="range" id="axe-r" disabled></vera-range>`,
    );
    const run = async () => (await window.axe.run(wrap)).violations.map((v) => v.id);
    expect(await run(), ON).to.deep.equal([]);
    wrap.querySelector('input').removeAttribute('aria-label');
    expect(await run(), `${ON}: CONTROL`).to.deep.equal(['label']);
    wrap.remove();
  });
});
