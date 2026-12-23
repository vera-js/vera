/**
 * **<vera-checkbox> in the three engines: what jsdom cannot answer.** A real click on a mixed box, and one a later
 * listener cancels; Space toggles and Enter does not; the 24px target at every size; the check drawing itself in, and
 * not under reduced motion; the circle; look none; the forced-colors rules as the engine parsed them (this runner has
 * no forced-colors emulation); the look alone on a plain input; the field's label reaching the input; and axe over
 * every state. `<vera-switch>`, its own package, has its own file (`switch.test.js`). Correctness only, headless:
 * never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/checkbox/dist/development/vera-checkbox.js';
import { adopt } from '../../packages/components/checkbox/dist/development/vera-checkbox-look.js';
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

describe('vera-checkbox: mixed', () => {
  it('a real click on a mixed box checks it, clears mixed and the attribute, with one input and one change', async () => {
    const wrap = await mount(`<vera-checkbox indeterminate>${LABELED()}</vera-checkbox>`);
    const host = wrap.querySelector('vera-checkbox');
    const input = host.querySelector('input');
    expect(input.indeterminate, `${ON}: CONTROL: the attribute set the property`).to.equal(true);
    const events = [];
    input.addEventListener('input', () => events.push('input'));
    input.addEventListener('change', () => events.push('change'));
    await clickOn(input);
    flush();
    expect({ checked: input.checked, mixed: input.indeterminate, attribute: host.hasAttribute('indeterminate'), events }, ON).to.deep.equal({
      checked: true,
      mixed: false,
      attribute: false,
      events: ['input', 'change'],
    });
    wrap.remove();
  });

  for (const how of ['a real click', 'input.click()'])
    it(`${how} that a later listener on the document cancels leaves the box mixed, unchecked, and the attribute on`, async () => {
      const wrap = await mount(`<vera-checkbox indeterminate>${LABELED()}</vera-checkbox>`);
      const host = wrap.querySelector('vera-checkbox');
      const input = host.querySelector('input');
      let canceled = 0;
      const cancel = (event) => {
        if (event.target === input) {
          event.preventDefault();
          canceled += 1;
        }
      };
      document.addEventListener('click', cancel);
      if (how === 'a real click') await clickOn(input);
      else input.click();
      flush();
      document.removeEventListener('click', cancel);
      expect(canceled, `${ON}: CONTROL: the click reached the canceling listener`).to.equal(1);
      expect({ checked: input.checked, mixed: input.indeterminate, attribute: host.hasAttribute('indeterminate') }, ON).to.deep.equal({
        checked: false,
        mixed: true,
        attribute: true,
      });
      wrap.remove();
    });

  /**
   * Read after one microtask turn, not at the next frame: a page paints only after its microtask checkpoint, so a dash
   * there is a dash before any paint; and in this runner's Chromium the next frame came more than 500 ms after the
   * write, so a frame-timed read could not tell a deferred dash from a prompt one.
   */
  it('the attribute written by script shows the dash before the page can paint, and its removal clears it there', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox>`);
    const host = wrap.querySelector('vera-checkbox');
    const input = wrap.querySelector('input');
    expect(input.matches(':indeterminate'), `${ON}: CONTROL: not mixed before the write`).to.equal(false);
    /** No flush(): what a page's own script gets when it sets the attribute and yields. */
    host.setAttribute('indeterminate', '');
    await Promise.resolve();
    expect(input.matches(':indeterminate'), `${ON}: mixed by the end of the microtask checkpoint`).to.equal(true);
    host.removeAttribute('indeterminate');
    await Promise.resolve();
    expect(input.matches(':indeterminate'), `${ON}: no longer mixed by the end of the microtask checkpoint`).to.equal(false);
    wrap.remove();
  });
});

describe('the keyboard: Space only', () => {
  it('Space toggles, Enter changes nothing', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox>`);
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
  it('the input is a target of at least 24px at the page size and at a small one, and grows with a large one; the visible box is 1.125em of the page', async () => {
    const wrap = await mount(
      `<div style="font-size: 16px"><vera-checkbox>${LABELED()}</vera-checkbox></div>` +
        `<div style="font-size: 12px"><vera-checkbox>${LABELED()}</vera-checkbox></div>` +
        `<div style="font-size: 32px"><vera-checkbox>${LABELED()}</vera-checkbox></div>`,
    );
    const [check16, check12, check32] = wrap.querySelectorAll('input');
    for (const [name, input] of [['16px', check16], ['12px', check12]]) {
      expect(box(input).width, `${ON}: ${name} width`).to.be.at.least(24);
      expect(box(input).height, `${ON}: ${name} height`).to.be.at.least(24);
    }
    expect(check16.clientWidth, `${ON}: the visible box at 16px`).to.be.closeTo(18, 0.5);
    expect(box(check16).width, `${ON}: CONTROL: at 16px, 18px and a 4px ring a side (13px less half the box)`).to.be.closeTo(26, 0.5);
    expect(box(check32).width, `${ON}: at 32px the box is 1.5em`).to.be.closeTo(48, 0.5);
    expect(style(check16).appearance, `${ON}: CONTROL: the look applied`).to.equal('none');
    wrap.remove();
  });

  it('on paper the box is painted: browsers leave backgrounds out by default (CONTROL: look none asks for nothing)', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED(' checked')}</vera-checkbox><vera-checkbox data-vera-look="none">${LABELED(' checked')}</vera-checkbox>`);
    const printed = (s) => s.printColorAdjust || s.webkitPrintColorAdjust;
    expect([...wrap.querySelectorAll('input')].map((input) => printed(style(input))), ON).to.deep.equal(['exact', 'economy']);
    wrap.remove();
  });

  it('a failed check has an edge of its own, checked or not (CONTROL: before, the edge is the usual one)', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox><vera-checkbox>${LABELED(' checked')}</vera-checkbox>`);
    wrap.style.setProperty('--vera-danger', 'rgb(200, 1, 2)');
    for (const input of wrap.querySelectorAll('input')) {
      const which = `${ON}: checkbox${input.checked ? ', checked' : ''}`;
      expect(style(input).boxShadow, `${which}, CONTROL`).to.not.contain('rgb(200, 1, 2)');
      input.setAttribute('aria-invalid', 'true');
      expect(style(input).boxShadow, which).to.contain('rgb(200, 1, 2)');
    }
    wrap.remove();
  });

  /**
   * The draw-in read as the engine's own record of it, `getAnimations()`: a CSS transition is listed there from the
   * style change that starts it, so the row needs no time to pass. A box checked at load is drawn already (a transition
   * never runs on the first style), and an unchecked one carries the strokes at no size.
   */
  it('checking draws the check in: the strokes grow from no size by a transition; a box checked at load is drawn at once', async () => {
    const wrap = await mount(`<div style="font-size: 16px"><vera-checkbox>${LABELED()}</vera-checkbox><vera-checkbox>${LABELED(' checked')}</vera-checkbox></div>`);
    const [off, on] = wrap.querySelectorAll('input');
    const drawing = (input) => input.getAnimations().filter((animation) => animation.transitionProperty === 'background-size').length;
    expect(style(off).backgroundSize, `${ON}: unchecked, the strokes are at no size`).to.equal('0px 0px, 0px 0px');
    expect(style(on).backgroundSize, `${ON}: CONTROL: checked at load, drawn (.3em and .5em at 16px)`).to.equal('4.8px 4.8px, 8px 8px');
    expect(drawing(on), `${ON}: checked at load, nothing ran`).to.equal(0);
    /** A click in this task, not a pointer's: the draw lasts .2s, and a round trip to the runner can outlast it. */
    off.click();
    expect(off.checked, `${ON}: CONTROL: the click checked it`).to.equal(true);
    expect(drawing(off), `${ON}: checking started the draw`).to.equal(1);
    off.click();
    expect(drawing(off), `${ON}: unchecking clears at once`).to.equal(0);
    wrap.remove();
  });

  it('under reduced motion the check appears at once', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox>`);
    const input = wrap.querySelector('input');
    /** A transition never runs from an element's first style: the unchecked box is styled before the click, as a page paints it. */
    expect(style(input).backgroundSize, `${ON}: CONTROL: unchecked, the strokes are at no size`).to.equal('0px 0px, 0px 0px');
    input.click();
    expect(input.getAnimations().length, `${ON}: CONTROL: with motion, checking draws`).to.equal(1);
    input.click();
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      input.click();
      expect(input.checked, `${ON}: CONTROL: the click checked it`).to.equal(true);
      expect(input.getAnimations().length, `${ON}: no transition ran`).to.equal(0);
      expect(style(input).backgroundSize, `${ON}: drawn at once`).to.not.equal('0px 0px, 0px 0px');
    } finally {
      await emulateMedia({ reducedMotion: 'no-preference' });
    }
    wrap.remove();
  });

  it('shape="circle" rounds the box to a circle, on the element and on a plain input; without it the corners stay', async () => {
    const wrap = await mount(`<vera-checkbox shape="circle">${LABELED()}</vera-checkbox><vera-checkbox>${LABELED()}</vera-checkbox>`);
    const [round, square] = wrap.querySelectorAll('input');
    expect(style(round).borderTopLeftRadius, `${ON}: the circle`).to.equal('50%');
    expect(style(square).borderTopLeftRadius, `${ON}: CONTROL: no shape, no circle`).to.not.equal('50%');
    /** Another element's own shape around it (an avatar's) is not the checkbox's. */
    const outer = await mount(`<div shape="circle"><vera-checkbox>${LABELED()}</vera-checkbox></div>`);
    expect(style(outer.querySelector('input')).borderTopLeftRadius, `${ON}: a shape further out does not round it`).to.not.equal('50%');
    outer.remove();
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'open' });
    adopt(root);
    root.innerHTML = '<label><input type="checkbox" data-vera-checkbox shape="circle"> Round</label>';
    expect(style(root.querySelector('input')).borderTopLeftRadius, `${ON}: the look alone, shape on the input`).to.equal('50%');
    host.remove();
    wrap.remove();
  });

  it("look none leaves the engine's own control", async () => {
    const wrap = await mount(`<vera-checkbox data-vera-look="none">${LABELED()}</vera-checkbox>`);
    for (const input of wrap.querySelectorAll('input')) {
      expect(style(input).appearance, `${ON}: no look`).to.not.equal('none');
      expect(input.getAttribute('data-vera-look'), `${ON}: CONTROL: the host's opt-out reached the input`).to.equal('none');
    }
    wrap.remove();
  });

  it('forced colors: the look keeps its edge and glyph in system colors, as the engine parsed the rules', async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox>`);
    const rules = document.adoptedStyleSheets.flatMap(rulesOf);
    for (const mark of ['data-vera-checkbox']) {
      const forced = rules.filter((rule) => rule.conditionText?.includes('forced-colors') && [...rule.cssRules].some((inner) => inner.selectorText.includes(mark)));
      expect(forced.length, `${ON}: ${mark}'s forced-colors rule was kept`).to.equal(1);
      const first = forced[0].cssRules[0].style;
      /** WebKit has no forced-colors mode and does not parse the property; the engines that do keep it. */
      if (CSS.supports('forced-color-adjust', 'none')) expect(first.getPropertyValue('forced-color-adjust'), `${ON}: ${mark} keeps its own drawing`).to.equal('none');
      else expect(ENGINE?.name, `${ON}: only WebKit lacks forced-color-adjust`).to.equal('WebKit');
      expect(first.getPropertyValue('box-shadow').toLowerCase(), `${ON}: ${mark}'s edge`).to.include('buttontext');
      /** Disabled keeps the box's Canvas (only the switch's track needs taking back from Highlight). */
      const disabled = [...forced[0].cssRules].find((inner) => inner.selectorText.includes(':disabled'));
      expect(disabled?.style.getPropertyValue('background-color').toLowerCase(), `${ON}: ${mark} disabled, its background`).to.equal('');
    }
    wrap.remove();
  });
});

describe('the look alone: a plain input and adopt(root)', () => {
  /**
   * In a shadow root of its own, so the element's adoption into the document (the rows above) cannot carry the look
   * here: only the `./look` entry's `adopt` can. The control is the same markup before the call.
   */
  it('a plain input marked data-vera-checkbox takes the look once its root adopts it; an unmarked one keeps the engine\'s', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.style.fontSize = '16px';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<label><input type="checkbox" data-vera-checkbox name="a"> Marked</label><label><input type="checkbox" name="b"> Plain</label>';
    const [marked, plain] = root.querySelectorAll('input');
    expect(style(marked).appearance, `${ON}: CONTROL: before adopt, the engine's own control`).to.not.equal('none');
    adopt(root);
    expect(style(marked).appearance, `${ON}: adopted, the look`).to.equal('none');
    expect(marked.clientWidth, `${ON}: the visible box at 16px`).to.be.closeTo(18, 0.5);
    expect(box(marked).height, `${ON}: a 24px target`).to.be.at.least(24);
    expect(style(plain).appearance, `${ON}: an unmarked input is left alone`).to.not.equal('none');
    adopt(root);
    expect(root.adoptedStyleSheets.length, `${ON}: adopted again, still one sheet`).to.equal(1);
    expect(marked.hasAttribute('data-vera-look'), `${ON}: nothing is written onto the input`).to.equal(false);
    host.remove();
  });

  it("adopt(document) on a page the element already styled adds no second sheet: the two share the root's one", async () => {
    const wrap = await mount(`<vera-checkbox>${LABELED()}</vera-checkbox>`);
    const ours = () => document.adoptedStyleSheets.filter((sheet) => rulesOf(sheet).some((rule) => (rule.selectorText ?? '').includes('data-vera-checkbox'))).length;
    expect(ours(), `${ON}: CONTROL: the element adopted the look`).to.equal(1);
    adopt(document);
    expect(ours(), ON).to.equal(1);
    wrap.remove();
  });
});

describe('before the script runs', () => {
  /**
   * The same markup and the same module script in a frame, sandboxed without `allow-scripts` (so the script never
   * runs; `allow-same-origin` lets this page reach in) or not sandboxed at all (the control: there it runs and serves
   * the input). The author's input is a checkbox either way: a real click checks it, the form submits its value, and
   * reset clears it.
   */
  const framed = async (sandbox) => {
    const frame = document.createElement('iframe');
    if (sandbox !== null) frame.setAttribute('sandbox', sandbox);
    frame.style.cssText = 'width: 300px; height: 120px; border: 0';
    frame.srcdoc =
      '<form><vera-checkbox><label><input type="checkbox" name="n" value="yes"> Label</label></vera-checkbox><button type="reset">Reset</button></form>' +
      "<script type=\"module\">import { wire } from '/packages/core/dist/development/vera.js';" +
      "import { renderer } from '/packages/renderer/dist/development/vera-renderer.js';" +
      "wire([renderer]); await import('/packages/components/checkbox/dist/development/vera-checkbox.js');</script>";
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;
    return frame;
  };
  const served = async (frame) => {
    for (let i = 0; i < 100 && !frame.contentDocument.querySelector('input').hasAttribute('data-vera-checkbox'); i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    return frame.contentDocument.querySelector('input').hasAttribute('data-vera-checkbox');
  };

  it("with scripts blocked the author's input is still a checkbox: a real click checks it, the form submits its value, and reset clears it", async () => {
    const control = await framed(null);
    expect(await served(control), `${ON}: CONTROL: without the sandbox the script runs and serves the input`).to.equal(true);
    control.remove();
    const frame = await framed('allow-same-origin allow-forms');
    const doc = frame.contentDocument;
    const input = doc.querySelector('input');
    expect(await served(frame), `${ON}: the script did not run`).to.equal(false);
    const at = frame.getBoundingClientRect();
    const r = input.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(at.x + r.x + r.width / 2), Math.round(at.y + r.y + r.height / 2)] });
    expect(input.checked, `${ON}: a real click checks it`).to.equal(true);
    expect(new frame.contentWindow.FormData(doc.querySelector('form')).get('n'), `${ON}: the form submits its value`).to.equal('yes');
    const reset = doc.querySelector('button').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(at.x + reset.x + reset.width / 2), Math.round(at.y + reset.y + reset.height / 2)] });
    expect(input.checked, `${ON}: reset clears it`).to.equal(false);
    frame.remove();
  });
});

describe('vera-field', () => {
  it("inside a field, the input takes the field's label, and nothing is said", async () => {
    said.length = 0;
    const wrap = await mount('<vera-field><label>Subscribe</label><vera-checkbox><input type="checkbox"></vera-checkbox></vera-field>');
    const input = wrap.querySelector('input');
    const names = () => {
      const named = [...(input.labels ?? [])].map((label) => label.textContent.trim());
      const by = input.getAttribute('aria-labelledby');
      if (by !== null) for (const id of by.split(/\s+/)) named.push(document.getElementById(id)?.textContent.trim());
      return named;
    };
    await until(() => names().includes('Subscribe'), "the field's label names the input", 2000);
    /** A barrier: the element's development check is a 0 ms timer set when the input was served, and equal timers run in the order they were set. */
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(names(), `${ON}: the field's label names the input`).to.include('Subscribe');
    expect(said.filter((line) => line.includes('checkbox')), ON).to.deep.equal([]);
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
    const wrap = await mount(
      `<vera-checkbox>${LABELED()}</vera-checkbox><vera-checkbox>${LABELED(' checked')}</vera-checkbox>` +
        `<vera-checkbox indeterminate>${LABELED()}</vera-checkbox><vera-checkbox>${LABELED(' disabled')}</vera-checkbox>`,
    );
    const result = await window.axe.run(wrap);
    expect(result.passes.length, `${ON}: CONTROL: axe checked something`).to.be.above(0);
    expect(
      result.violations.map((v) => `${v.id}: ${v.nodes.length}`),
      ON,
    ).to.deep.equal([]);
    wrap.remove();
  });
});
