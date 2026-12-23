/**
 * **<vera-switch> in the three engines: what jsdom cannot answer.** `role="switch"` under the look, and without it the
 * native switch where the engine has it and the role where it does not, never both, with the form value a checkbox's; Space toggles and Enter does not;
 * the 24px target at every size; the thumb's mirror under rtl and its jump under reduced motion; look none; the
 * forced-colors rules as the engine parsed them (this runner has no forced-colors emulation); the field's label reaching
 * the input; and axe over every state. Correctness only, headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/switch/dist/development/vera-switch.js';
import { adopt } from '../../packages/components/switch/dist/development/vera-switch-look.js';
import '../../packages/components/field/dist/development/vera-field.js';
import { ENGINE, ON } from './engine.js';
import { rulesOf } from './rules.js';
import { until } from './until.js';

wire([renderer]);

const said = [];
const warn = console.warn;
console.warn = (...args) => {
  said.push(String(args[0]));
  warn(...args);
};

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const style = (el) => getComputedStyle(el);
const box = (el) => el.getBoundingClientRect();
/** A real pointer click at the element's center. */
const clickOn = async (el) => {
  const r = box(el);
  await sendMouse({ type: 'click', position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] });
};
const LABELED = (attrs = '') => `<label><input type="checkbox" name="n"${attrs}> Label</label>`;

describe('vera-switch: the platform switch where it exists', () => {
  /**
   * Which engines expose the native switch (`HTMLInputElement.prototype.switch`), measured, and it is per platform, not
   * per engine: Playwright's WebKit 27 has it on macOS and not on Windows 11 or the Linux CI runner; Chromium 159 and
   * Firefox 159 have it nowhere (2026-11-26). Safari 17.4 ships it. A runner that gains or loses it turns this red, so the
   * table is updated with the browser ledger; where it is absent, the native branch is met in jsdom with it faked present.
   */
  /** The OS from `navigator.platform`: Playwright's WebKit says "Macintosh" in its user agent on Windows too (measured). */
  const MAC = navigator.platform.startsWith('Mac');
  const NATIVE = { Chromium: false, Firefox: false, WebKit: MAC };

  it('under the look the input carries role="switch" and no native switch; without it, the native switch where the engine has it and the role elsewhere: never both', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch><vera-switch data-vera-look="none">${LABELED()}</vera-switch>`);
    const [looked, plain] = wrap.querySelectorAll('input');
    const native = 'switch' in HTMLInputElement.prototype;
    expect(native, `${ON}: the native switch, as measured for this engine`).to.equal(NATIVE[ENGINE?.name]);
    /** The platform's switch would override the look's layout: on macOS WebKit 27 an input[switch] computes display inline. */
    expect([looked.hasAttribute('switch'), looked.getAttribute('role')], `${ON}: under the look`).to.deep.equal([false, 'switch']);
    expect([plain.hasAttribute('switch'), plain.getAttribute('role')], `${ON}: without the look`).to.deep.equal([native, native ? null : 'switch']);
    wrap.remove();
  });

  it("it submits exactly as a checkbox does, and its label's text is the same in both states", async () => {
    const wrap = await mount(`<form><vera-switch>${LABELED()}</vera-switch><input type="checkbox" name="n2" checked></form>`);
    const form = wrap.querySelector('form');
    const input = wrap.querySelector('vera-switch input');
    const label = wrap.querySelector('label').textContent;
    expect([...new FormData(form).keys()], `${ON}: off, it submits nothing`).to.deep.equal(['n2']);
    await clickOn(input);
    expect(input.checked, `${ON}: the click turned it on`).to.equal(true);
    expect(new FormData(form).get('n'), `${ON}: on, the value a checkbox submits`).to.equal(new FormData(form).get('n2'));
    expect(wrap.querySelector('label').textContent, `${ON}: the label is unchanged`).to.equal(label);
    wrap.remove();
  });
});

describe('the keyboard: Space only', () => {
  it('Space toggles, Enter changes nothing', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch>`);
    const input = wrap.querySelector('input');
    input.focus();
    await sendKeys({ press: 'Enter' });
    expect(input.checked, `${ON}: Enter`).to.equal(false);
    await sendKeys({ press: 'Space' });
    expect(input.checked, `${ON}: CONTROL: Space toggles`).to.equal(true);
    wrap.remove();
  });
});

describe('the look', () => {
  it('the input is a target of at least 24px at the page size and at a small one', async () => {
    const wrap = await mount(
      `<div style="font-size: 16px"><vera-switch>${LABELED()}</vera-switch></div>` + `<div style="font-size: 12px"><vera-switch>${LABELED()}</vera-switch></div>`,
    );
    const [switch16, switch12] = wrap.querySelectorAll('input');
    for (const [name, input] of [['16px', switch16], ['12px', switch12]]) {
      expect(box(input).width, `${ON}: ${name} width`).to.be.at.least(24);
      expect(box(input).height, `${ON}: ${name} height`).to.be.at.least(24);
    }
    expect(switch16.clientWidth, `${ON}: the visible track at 16px is 2.25em`).to.be.closeTo(36, 0.5);
    expect(style(switch16).appearance, `${ON}: CONTROL: the look applied`).to.equal('none');
    wrap.remove();
  });

  it('on paper the track and the thumb are painted: browsers leave backgrounds out by default (CONTROL: look none asks for nothing)', async () => {
    const wrap = await mount(`<vera-switch>${LABELED(' checked')}</vera-switch><vera-switch data-vera-look="none">${LABELED(' checked')}</vera-switch>`);
    const printed = (s) => s.printColorAdjust || s.webkitPrintColorAdjust;
    expect([...wrap.querySelectorAll('input')].map((input) => printed(style(input))), ON).to.deep.equal(['exact', 'economy']);
    wrap.remove();
  });

  it('a failed check has an edge of its own, on or off (CONTROL: before, the edge is the usual one)', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch><vera-switch>${LABELED(' checked')}</vera-switch>`);
    wrap.style.setProperty('--vera-danger', 'rgb(200, 1, 2)');
    for (const input of wrap.querySelectorAll('input')) {
      const which = `${ON}: switch${input.checked ? ', on' : ''}`;
      expect(style(input).boxShadow, `${which}, CONTROL`).to.not.contain('rgb(200, 1, 2)');
      input.setAttribute('aria-invalid', 'true');
      expect(style(input).boxShadow, which).to.contain('rgb(200, 1, 2)');
    }
    wrap.remove();
  });

  it("look none leaves the engine's own control", async () => {
    const wrap = await mount(`<vera-switch data-vera-look="none">${LABELED()}</vera-switch>`);
    const input = wrap.querySelector('input');
    expect(style(input).appearance, `${ON}: no look`).to.not.equal('none');
    expect(input.getAttribute('data-vera-look'), `${ON}: CONTROL: the host's opt-out reached the input`).to.equal('none');
    wrap.remove();
  });

  it("the switch's thumb sits at the inline start off and the end on, mirrored under rtl", async () => {
    const wrap = await mount(
      `<vera-switch>${LABELED()}</vera-switch><vera-switch>${LABELED(' checked')}</vera-switch>` +
        `<div dir="rtl"><vera-switch>${LABELED()}</vera-switch><vera-switch>${LABELED(' checked')}</vera-switch></div>`,
    );
    const [off, on, rtlOff, rtlOn] = [...wrap.querySelectorAll('input')].map((input) => style(input).backgroundPositionX.split(',')[0].trim());
    expect(off, `${ON}: CONTROL: off and on differ`).to.not.equal(on);
    expect(rtlOff, `${ON}: off under rtl is on's place`).to.equal(on);
    expect(rtlOn, `${ON}: on under rtl is off's place`).to.equal(off);
    wrap.remove();
  });

  it('the thumb slides, and under reduced motion it jumps', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch>`);
    const input = wrap.querySelector('input');
    expect(style(input).transitionDuration, `${ON}: CONTROL: it slides`).to.not.match(/^0s(, 0s)*$/);
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      expect(style(input).transitionDuration, `${ON}: reduced motion`).to.match(/^0s(, 0s)*$/);
    } finally {
      await emulateMedia({ reducedMotion: 'no-preference' });
    }
    wrap.remove();
  });

  it('forced colors: the look keeps its edge and thumb in system colors, as the engine parsed the rules', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch>`);
    const rules = document.adoptedStyleSheets.flatMap(rulesOf);
    const mark = 'data-vera-switch';
    const forced = rules.filter((rule) => rule.conditionText?.includes('forced-colors') && [...rule.cssRules].some((inner) => inner.selectorText.includes(mark)));
    expect(forced.length, `${ON}: ${mark}'s forced-colors rule was kept`).to.equal(1);
    const first = forced[0].cssRules[0].style;
    /** WebKit has no forced-colors mode and does not parse the property; the engines that do keep it. */
    if (CSS.supports('forced-color-adjust', 'none')) expect(first.getPropertyValue('forced-color-adjust'), `${ON}: ${mark} keeps its own drawing`).to.equal('none');
    else expect(ENGINE?.name, `${ON}: only WebKit lacks forced-color-adjust`).to.equal('WebKit');
    expect(first.getPropertyValue('box-shadow').toLowerCase(), `${ON}: ${mark}'s edge`).to.include('buttontext');
    /** Disabled takes the track back to Canvas, so a disabled switch that is on does not keep `:checked`'s Highlight. */
    const disabled = [...forced[0].cssRules].find((inner) => inner.selectorText.includes(':disabled'));
    expect(disabled?.style.getPropertyValue('background-color').toLowerCase(), `${ON}: ${mark} disabled, its background`).to.equal('canvas');
    wrap.remove();
  });
});

describe('the look alone: a plain input and adopt(root)', () => {
  /**
   * In a shadow root of its own, so the element's adoption into the document (the rows above) cannot carry the look
   * here: only the `./look` entry's `adopt` can. The control is the same markup before the call.
   */
  it('a plain input marked data-vera-switch takes the look once its root adopts it; an unmarked one keeps the engine\'s', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.style.fontSize = '16px';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<label><input type="checkbox" role="switch" data-vera-switch name="a"> Marked</label><label><input type="checkbox" name="b"> Plain</label>';
    const [marked, plain] = root.querySelectorAll('input');
    expect(style(marked).appearance, `${ON}: CONTROL: before adopt, the engine's own control`).to.not.equal('none');
    adopt(root);
    expect(style(marked).appearance, `${ON}: adopted, the look`).to.equal('none');
    expect(marked.clientWidth, `${ON}: the visible track at 16px`).to.be.closeTo(36, 0.5);
    expect(box(marked).height, `${ON}: a 24px target`).to.be.at.least(24);
    expect(style(plain).appearance, `${ON}: an unmarked input is left alone`).to.not.equal('none');
    adopt(root);
    expect(root.adoptedStyleSheets.length, `${ON}: adopted again, still one sheet`).to.equal(1);
    expect(marked.hasAttribute('data-vera-look'), `${ON}: nothing is written onto the input`).to.equal(false);
    host.remove();
  });

  it("adopt(document) on a page the element already styled adds no second sheet: the two share the root's one", async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch>`);
    const ours = () => document.adoptedStyleSheets.filter((sheet) => rulesOf(sheet).some((rule) => (rule.selectorText ?? '').includes('data-vera-switch'))).length;
    expect(ours(), `${ON}: CONTROL: the element adopted the look`).to.equal(1);
    adopt(document);
    expect(ours(), ON).to.equal(1);
    wrap.remove();
  });
});

describe('vera-field', () => {
  it("inside a field, the input takes the field's label, and nothing is said", async () => {
    said.length = 0;
    const wrap = await mount('<vera-field><label>Wi-Fi</label><vera-switch><input type="checkbox"></vera-switch></vera-field>');
    const input = wrap.querySelector('input');
    const names = () => {
      const named = [...(input.labels ?? [])].map((label) => label.textContent.trim());
      const by = input.getAttribute('aria-labelledby');
      if (by !== null) for (const id of by.split(/\s+/)) named.push(document.getElementById(id)?.textContent.trim());
      return named;
    };
    await until(() => names().includes('Wi-Fi'), "the field's label names the input", 2000);
    /** A barrier: the element's development check is a 0 ms timer set when the input was served, and equal timers run in the order they were set. */
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(names(), `${ON}: the field's label names the input`).to.include('Wi-Fi');
    expect(said.filter((line) => line.includes('switch')), ON).to.deep.equal([]);
    wrap.remove();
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

  it('no violations over every state', async () => {
    const wrap = await mount(`<vera-switch>${LABELED()}</vera-switch><vera-switch>${LABELED(' checked')}</vera-switch><vera-switch>${LABELED(' disabled')}</vera-switch>`);
    const result = await window.axe.run(wrap);
    expect(result.passes.length, `${ON}: CONTROL: axe checked something`).to.be.above(0);
    expect(
      result.violations.map((v) => `${v.id}: ${v.nodes.length}`),
      ON,
    ).to.deep.equal([]);
    wrap.remove();
  });
});
