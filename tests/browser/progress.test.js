/**
 * **<vera-progress> in the three engines, with `@verajs/styles` not wired: what jsdom cannot answer.** That each engine
 * reflects a property write, so the text and the ring follow it before paint; the look, by what the engine computed for
 * the bar itself and, for the pseudo-elements (which `getComputedStyle` does not read on every engine), by the rules the
 * engine kept; indeterminate in motion, under reduced motion and right to left; forced colors; the page's own rule
 * winning; the tones' contrast; a shadow root; the bar with scripts blocked; axe. Correctness only, headless.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/progress/dist/development/vera-progress.js';
import { defineAs } from '../../packages/components/progress/dist/development/vera-progress-element.js';
import { ENGINE, ON } from './engine.js';
import { rulesOf } from './rules.js';
import { until } from './until.js';

wire([renderer]);
defineAs('my-progress');

const mount = async (inner, parent = document.body) => {
  const wrap = document.createElement('div');
  wrap.style.width = '200px';
  wrap.innerHTML = inner;
  parent.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const style = (el) => getComputedStyle(el);
/** The motion itself: beside it stands the animation of nothing by which the script hears a bar of the page's own. */
const moving = (el) => style(el).animationName.split(', ')[0];
const bar = (more = ' value="0.5"') => `<progress aria-label="Upload"${more}></progress>`;
const VALUE = '<span data-vera-part="value"></span>';
const rules = () => {
  const sheet = document.adoptedStyleSheets.find((s) => [...s.cssRules].some((r) => r.cssText.includes('vera-progress-slide')));
  expect(sheet, `${ON}: CONTROL: the look is adopted into the document`).to.not.equal(undefined);
  return rulesOf(sheet);
};

describe('following the bar', () => {
  it('a value and a max written as properties reach the text and the ring by the end of the microtask checkpoint, before paint', async () => {
    const wrap = await mount(`<vera-progress shape="circle" lang="en">${VALUE}${bar(' value="10" max="100"')}</vera-progress>`);
    const control = wrap.querySelector('progress');
    const read = () => [wrap.querySelector('span').textContent, control.style.getPropertyValue('--_vera-progress-at')];
    expect(read(), `${ON}: CONTROL: at first`).to.deep.equal(['10%', '0.1']);
    control.value = 40;
    await Promise.resolve();
    expect(read(), `${ON}: value`).to.deep.equal(['40%', '0.4']);
    control.max = 80;
    await Promise.resolve();
    expect(read(), `${ON}: max`).to.deep.equal(['50%', '0.5']);
    control.removeAttribute('value');
    await Promise.resolve();
    expect(read(), `${ON}: no value`).to.deep.equal(['', '0']);
    control.value = null;
    await Promise.resolve();
    expect(read(), `${ON}: null is 0, not indeterminate`).to.deep.equal(['0%', '0']);
    wrap.remove();
  });

  it('completion is said once, in the document region, and a tick is not', async () => {
    const wrap = await mount(`<vera-progress done-label="Upload complete">${bar(' value="0"')}</vera-progress><vera-progress done-label="sentinel">${bar(' value="0"')}</vera-progress>`);
    const [control, sentinel] = wrap.querySelectorAll('progress');
    const said = () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((m) => m.textContent);
    for (const value of [0.3, 0.6, 1, 0.5, 1]) {
      control.value = value;
      await Promise.resolve();
    }
    sentinel.value = 1;
    await until(() => said().includes('sentinel'), 'the sentinel in the region', 4000);
    expect(said(), ON).to.deep.equal(['Upload complete', 'sentinel']);
    wrap.remove();
  });
});

describe('the look', () => {
  it('a buffer is a lighter layer of the track as long as its share, from the start of the line; none without it (CONTROL)', async () => {
    const wrap = await mount(`<vera-progress buffer="70">${bar(' value="30" max="100"')}</vera-progress><vera-progress dir="rtl" buffer="70">${bar(' value="30" max="100"')}</vera-progress><vera-progress>${bar(' value="30" max="100"')}</vera-progress>`);
    const [ltr, rtl, none] = [...wrap.querySelectorAll('progress')];
    const first = (value) => value.split(',')[0].trim();
    expect(first(style(ltr).backgroundSize), ON).to.equal('70% 100%');
    expect(['0% 0%', '0px 0px'], ON).to.include(first(style(ltr).backgroundPosition));
    expect(['100% 0%', '100% 0px'], `${ON}: right to left`).to.include(first(style(rtl).backgroundPosition));
    expect(first(style(none).backgroundSize), `${ON}: CONTROL`).to.equal('0% 100%');
    wrap.remove();
  });

  it('on paper the bar is painted (CONTROL: an unserved progress asks for nothing)', async () => {
    const wrap = await mount(`<vera-progress>${bar()}</vera-progress>${bar()}`);
    const printed = (s) => s.printColorAdjust || s.webkitPrintColorAdjust;
    expect([...wrap.querySelectorAll('progress')].map((el) => printed(style(el))), ON).to.deep.equal(['exact', 'economy']);
    wrap.remove();
  });

  it('the bar fills its container at the scale or token given; CONTROL: an unserved progress keeps the engine\'s own', async () => {
    const wrap = await mount(
      `<div style="font-size: 16px"><vera-progress>${bar()}</vera-progress><vera-progress scale="sm">${bar()}</vera-progress><vera-progress scale="lg">${bar()}</vera-progress>` +
        `<vera-progress style="--vera-progress-size: 20px">${bar()}</vera-progress><my-progress>${bar()}</my-progress></div>${bar()}`,
    );
    const boxes = [...wrap.querySelectorAll('progress')].map((el) => [style(el).appearance, el.offsetWidth, el.offsetHeight]);
    expect(boxes.slice(0, 5), ON).to.deep.equal([
      ['none', 200, 8],
      ['none', 200, 4],
      ['none', 200, 14],
      ['none', 200, 20],
      ['none', 200, 8],
    ]);
    expect(boxes[5][0], `${ON}: CONTROL`).to.not.equal('none');
    wrap.remove();
  });

  it('a ring is a square of its scale, masked, its paint an angle that follows the value', async () => {
    const wrap = await mount(
      `<div style="font-size: 16px"><vera-progress shape="circle">${bar(' value="0.25"')}</vera-progress><vera-progress shape="circle" scale="sm">${bar()}</vera-progress><vera-progress shape="circle" scale="lg">${bar()}</vera-progress><vera-progress>${bar()}</vera-progress></div>`,
    );
    const [md, sm, lg, line] = wrap.querySelectorAll('progress');
    expect([md, sm, lg].map((el) => [el.offsetWidth, el.offsetHeight]), ON).to.deep.equal([[40, 40], [24, 24], [64, 64]]);
    expect(style(md).maskImage, `${ON}: cut to a ring`).to.include('radial-gradient');
    expect(style(line).maskImage, `${ON}: CONTROL: a bar is not`).to.equal('none');
    const before = style(md).backgroundImage;
    expect(before, ON).to.include('conic-gradient');
    md.value = 0.75;
    await Promise.resolve();
    expect(style(md).backgroundImage, `${ON}: the angle moved`).to.not.equal(before);
    wrap.remove();
  });

  /**
   * A pseudo-element's computed style is not readable on every engine, so the rule each engine KEPT is read: the one
   * that fills a bar on this engine, and the ring's and the busy bar's that clear it, in that order.
   */
  it("the engine kept the rule for its own value pseudo-element: filled for a bar, cleared for a busy one and for a ring", () => {
    const name = ENGINE?.name === 'Firefox' ? '::-moz-progress-bar' : '::-webkit-progress-value';
    const kept = rules().filter((rule) => rule.selectorText?.includes(name));
    expect(kept.length, `${ON}: ${name}`).to.equal(3);
    const fills = kept.map((rule) => rule.style.getPropertyValue('background') || rule.style.getPropertyValue('background-color'));
    expect(fills[0], `${ON}: the bar's fill`).to.include('--_vera-progress-fill');
    expect(fills.slice(1).join(' '), `${ON}: cleared, not filled`).to.not.include('--_vera-progress-fill');
    expect(kept[1].selectorText, ON).to.include(':indeterminate');
    expect(kept[2].selectorText, ON).to.include('data-vera-shape');
  });

  it('busy: the bar slides and the ring turns, and both move (CONTROL: with a value, neither is animated)', async () => {
    const wrap = await mount(`<vera-progress>${bar('')}</vera-progress><vera-progress shape="circle">${bar('')}</vera-progress><vera-progress>${bar()}</vera-progress><div dir="rtl"><vera-progress>${bar('')}</vera-progress></div>`);
    const [line, ring, done, rtl] = wrap.querySelectorAll('progress');
    await emulateMedia({ reducedMotion: 'no-preference' });
    expect([line, ring, done].map(moving), ON).to.deep.equal(['vera-progress-slide', 'vera-progress-turn', 'none']);
    expect([line, rtl].map((el) => style(el).animationDirection.split(', ')[0]), `${ON}: the slide is mirrored`).to.deep.equal(['normal', 'reverse']);
    const at = style(line).backgroundPositionX;
    const turned = style(ring).transform;
    await until(() => style(line).backgroundPositionX !== at && style(ring).transform !== turned, 'both to move', 3000);
    wrap.remove();
  });

  it('reduced motion: both pulse instead, in a paint no value has', async () => {
    const wrap = await mount(`<vera-progress>${bar('')}</vera-progress><vera-progress shape="circle">${bar('')}</vera-progress>`);
    const [line, ring] = wrap.querySelectorAll('progress');
    try {
      await emulateMedia({ reducedMotion: 'reduce' });
      expect(matchMedia('(prefers-reduced-motion: reduce)').matches, `${ON}: CONTROL: emulated`).to.equal(true);
      expect([line, ring].map(moving), ON).to.deep.equal(['vera-progress-pulse', 'vera-progress-pulse']);
      expect(style(line).backgroundPositionX, `${ON}: the segment stands in the middle`).to.equal('50%');
      expect(style(ring).backgroundImage, `${ON}: the ring in parts`).to.include('repeating-conic-gradient');
    } finally {
      await emulateMedia({ reducedMotion: 'no-preference' });
    }
    await until(() => moving(ring) === 'vera-progress-turn', `${ON}: CONTROL: it turns again`, 3000);
    wrap.remove();
  });

  it("danger is cut as well as colored, on the bar and on the ring; brand and neutral are not", async () => {
    const wrap = await mount(['danger', 'brand', 'neutral'].map((v) => `<vera-progress variant="${v}">${bar('')}</vera-progress><vera-progress variant="${v}" shape="circle">${bar()}</vera-progress>`).join(''));
    const cut = [...wrap.querySelectorAll('progress')].map((el) => style(el).backgroundImage.includes('repeating-'));
    expect(cut, ON).to.deep.equal([true, true, false, false, false, false]);
    wrap.remove();
  });

  it("each tone is at least 3:1 on the track, and the bar's edge on the page, in both schemes", async () => {
    const wrap = await mount(`<vera-progress>${bar()}</vera-progress><vera-progress variant="neutral">${bar()}</vera-progress><vera-progress variant="danger">${bar()}</vera-progress>`);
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
      for (const el of wrap.querySelectorAll('progress')) {
        /** A private property's color, resolved by the bar's own `outline-color`, which nothing here paints. */
        const resolve = (value) => {
          el.style.outlineColor = value;
          const color = style(el).outlineColor;
          el.style.outlineColor = '';
          return color;
        };
        const tone = resolve('var(--_vera-progress-tone)');
        const track = resolve('var(--_vera-progress-track)');
        expect(contrast(tone, track), `${ON}: ${scheme}: ${tone} on ${track}`).to.be.at.least(3);
        const edge = resolve('var(--vera-border-control, light-dark(#8a8a96, #686874))');
        expect(contrast(edge, scheme === 'light' ? '#fff' : '#0c0c10'), `${ON}: ${scheme}: the edge`).to.be.at.least(3);
        expect(style(el).boxShadow, `${ON}: the edge is drawn`).to.include(edge);
      }
    }
    wrap.remove();
  });

  it("a page's own rule wins over the bar's, whatever its order, and data-vera-look=\"none\" leaves the engine's bar", async () => {
    const page = document.createElement('style');
    page.textContent = 'progress { block-size: 30px; }';
    document.head.append(page);
    const wrap = await mount(`<vera-progress>${bar()}</vera-progress><vera-progress data-vera-look="none">${bar('')}</vera-progress>`);
    const [ours, none] = wrap.querySelectorAll('progress');
    expect(ours.offsetHeight, ON).to.equal(30);
    expect(style(ours).appearance, `${ON}: CONTROL: the rest of the look holds`).to.equal('none');
    expect(style(none).appearance, ON).to.not.equal('none');
    expect(style(none).animationName, ON).to.equal('none');
    page.remove();
    wrap.remove();
  });

  it('the value text keeps its digits one width; another component\'s value part gets nothing', async () => {
    const wrap = await mount(`<vera-progress>${VALUE}${bar()}</vera-progress><div>${VALUE}</div>`);
    expect([...wrap.querySelectorAll('span')].map((el) => style(el).fontVariantNumeric), ON).to.deep.equal(['tabular-nums', 'normal']);
    wrap.remove();
  });

  it('forced colors: the bar keeps its own drawing, in system colors', async () => {
    const wrap = await mount(`<vera-progress>${bar('')}</vera-progress>`);
    const control = wrap.querySelector('progress');
    const probe = (color) => {
      const span = document.createElement('span');
      span.style.cssText = `forced-color-adjust: none; color: ${color}`;
      document.body.append(span);
      const read = style(span).color;
      span.remove();
      return read;
    };
    if (ENGINE?.name !== 'WebKit') {
      const before = style(control).backgroundImage;
      await emulateMedia({ forcedColors: 'active' });
      try {
        expect(matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL: emulated`).to.equal(true);
        expect(style(control).forcedColorAdjust, ON).to.equal('none');
        expect(style(control).backgroundImage, `${ON}: CONTROL: not the tone it had`).to.not.equal(before);
        expect(style(control).backgroundImage, ON).to.include(probe('Highlight'));
        expect(style(control).boxShadow, ON).to.include(probe('CanvasText'));
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
    } else {
      /** WebKit has no forced-colors mode, so there the rule is read as the engine parsed it. */
      const forced = rules().find((rule) => rule.conditionText?.includes('forced-colors'));
      expect(forced.cssRules[0].style.getPropertyValue('--_vera-progress-tone').trim(), ON).to.equal('Highlight');
      expect(forced.cssRules[0].style.getPropertyValue('box-shadow').toLowerCase(), ON).to.include('canvastext');
    }
    wrap.remove();
  });

  it("follows the element into a user's shadow root", async () => {
    const wrap = await mount('');
    const root = wrap.attachShadow({ mode: 'open' });
    root.innerHTML = `<vera-progress>${bar()}</vera-progress>${bar()}`;
    flush();
    await Promise.resolve();
    const [served, bare] = root.querySelectorAll('progress');
    expect(style(served).appearance, ON).to.equal('none');
    expect(style(bare).appearance, `${ON}: CONTROL: an unserved one`).to.not.equal('none');
    wrap.remove();
  });
});

describe('before the script runs', () => {
  /** The bundle this page itself has loaded: the runner's names are not known in a frame, and each pass has its own. */
  const loaded = (name) => {
    const found = performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname).find((path) => new RegExp(`/${name}(?:\\.min)?\\.js$`).test(path));
    expect(found, `${ON}: CONTROL, ${name} is loaded`).to.be.a('string');
    return found;
  };
  /** The same markup and module in a frame with scripts blocked, and one without the sandbox, where they run. */
  const framed = async (sandbox) => {
    const [core, renderers, element] = ['vera', 'vera-renderer', 'vera-progress'].map(loaded);
    const frame = document.createElement('iframe');
    if (sandbox !== null) frame.setAttribute('sandbox', sandbox);
    frame.srcdoc =
      '<vera-progress><label for="p">Upload</label> <span data-vera-part="value">40%</span> <progress id="p" value="40" max="100"></progress></vera-progress>' +
      `<script type="module">import { wire } from '${core}';` +
      `import { renderer } from '${renderers}';` +
      `wire([renderer]); await import('${element}'); document.body.dataset.ran = '';</script>`;
    const ready = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await ready;
    return frame;
  };

  it("with scripts blocked the author's bar is the engine's own, with its value, label and served text", async () => {
    const control = await framed(null);
    await until(() => control.contentDocument.querySelector('progress').hasAttribute('data-vera-progress'), 'CONTROL: the script to serve the bar without the sandbox', 5000);
    control.remove();
    const frame = await framed('allow-same-origin');
    const doc = frame.contentDocument;
    const progress = doc.querySelector('progress');
    expect(doc.body.dataset.ran, `${ON}: the script did not run`).to.equal(undefined);
    expect([progress.position, progress.labels[0].textContent, doc.querySelector('span').textContent], ON).to.deep.equal([0.4, 'Upload', '40%']);
    expect(progress.offsetWidth, `${ON}: it is drawn`).to.be.above(0);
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

  it('no violations over the states; CONTROL: a button with no name is one', async () => {
    const wrap = await mount(
      `<vera-progress>${VALUE}${bar()}</vera-progress><vera-progress>${bar('')}</vera-progress><vera-progress shape="circle" variant="danger">${bar()}</vera-progress>` +
        '<vera-progress scale="lg" unit="megabyte"><label for="axe-p">Upload</label><span data-vera-part="value"></span><progress id="axe-p" value="5" max="10"></progress></vera-progress>',
    );
    const run = async () => (await window.axe.run(wrap)).violations.map((v) => v.id);
    expect(await run(), ON).to.deep.equal([]);
    /** Not a bar with no name: axe's rule for that reads `[role="progressbar"]` alone, never a native <progress>. */
    wrap.append(document.createElement('button'));
    expect(await run(), `${ON}: CONTROL`).to.deep.equal(['button-name']);
    wrap.remove();
  });
});
