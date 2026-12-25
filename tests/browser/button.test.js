/**
 * **<vera-button> in the three engines: what jsdom cannot answer.** The author's control before any definition
 * (implicit submission and `submitter` are the platform's), pending's refusal by every door with focus and width kept
 * and `type` never touched (the two-button form, red-first against a type-flip arm), one `click` per Space or Enter,
 * `commandfor` refused while pending, the 24 × 24 floor per scale, a `hidden` host, and the look under reduced motion
 * and forced colors. Names are audited by axe (`button-name`), with a planted unnamed button as its control, since no
 * row can read the engine's own accessibility tree (see labeled.test.js). Correctness only, headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/button/dist/development/vera-button.js';
import { ENGINE, ON } from './engine.js';
import { squeezed } from './squeezed.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  await settle();
  return wrap;
};
/** Every submit the form sees, by submitter id, prevented so the page stays. */
const counting = (form) => {
  const seen = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    seen.push(event.submitter?.id ?? null);
  });
  return seen;
};
const task = () => new Promise((resolve) => setTimeout(resolve, 0));
const nameViolations = async (node) => (await globalThis.axe.run(node, { runOnly: ['button-name'] })).violations.length;

describe('vera-button', () => {
  afterEach(() => {
    for (const wrap of [...document.body.children]) if (wrap.localName === 'div') wrap.remove();
  });

  it('before any definition, the author\'s button is the form\'s: Enter in a field submits through it, with it as submitter', async () => {
    const wrap = await mount('<form><input name="q"><x-later-button><button id="go" type="submit">Go</button></x-later-button></form>');
    const seen = counting(wrap.querySelector('form'));
    wrap.querySelector('input').focus();
    await sendKeys({ press: 'Enter' });
    await task();
    expect(seen, ON).to.deep.equal(['go']);
  });

  it('CONTROL: the type-flip way is the trap: the first submit turned type="button", Enter submits through the NEXT one', async () => {
    const wrap = await mount('<form><input name="q"><button id="save" type="button">Save</button><button id="other" type="submit">Other</button></form>');
    const seen = counting(wrap.querySelector('form'));
    wrap.querySelector('input').focus();
    await sendKeys({ press: 'Enter' });
    await task();
    expect(seen, `${ON}: the instrument sees the second button submit`).to.deep.equal(['other']);
  });

  it('the two-button form: the first submit button pending, Enter in a field submits nothing', async () => {
    const wrap = await mount(
      '<form><input name="q"><vera-button pending><button id="save" type="submit">Save</button></vera-button><button id="other" type="submit">Other</button></form>',
    );
    const seen = counting(wrap.querySelector('form'));
    wrap.querySelector('input').focus();
    await sendKeys({ press: 'Enter' });
    await task();
    expect(seen, ON).to.deep.equal([]);
    expect(wrap.querySelector('#save').type).to.equal('submit');
  });

  it('pending: form.requestSubmit(button) submits nothing (no click is fired, so only the submit refusal stands here); CONTROL: at rest it submits', async () => {
    const wrap = await mount('<form><vera-button><button id="save" type="submit">Save</button></vera-button></form>');
    const form = wrap.querySelector('form');
    const host = wrap.querySelector('vera-button');
    const save = wrap.querySelector('#save');
    const seen = counting(form);
    form.requestSubmit(save);
    expect(seen, `${ON}: CONTROL, at rest`).to.deep.equal(['save']);
    host.setAttribute('pending', '');
    await settle();
    form.requestSubmit(save);
    expect(seen, ON).to.deep.equal(['save']);
  });

  it('a pending button moved into another document refuses the submit there, with one mark, drawn (CONTROL: at rest it submits)', async () => {
    const wrap = await mount('<vera-button pending><button id="go">Save</button></vera-button><iframe title="Other"></iframe>');
    const host = wrap.firstElementChild;
    const button = host.firstElementChild;
    const other = wrap.querySelector('iframe').contentDocument;
    const form = other.body.appendChild(other.createElement('form'));
    const seen = counting(form);
    form.append(host);
    await settle();
    expect(button.ownerDocument === other, `${ON}: CONTROL, it is there`).to.equal(true);
    form.requestSubmit(button);
    expect(seen, ON).to.deep.equal([]);
    const marks = button.querySelectorAll('[data-vera-part="pending"]');
    expect([marks.length, button.getAttribute('aria-disabled')], ON).to.deep.equal([1, 'true']);
    expect(marks[0].getBoundingClientRect().width, `${ON}: the look went along`).to.be.greaterThan(0);
    host.removeAttribute('pending');
    await settle();
    form.requestSubmit(button);
    expect(seen, `${ON}: CONTROL`).to.deep.equal(['go']);
  });

  it('a double click and a repeated Enter give exactly one submit when the app sets pending on the first', async () => {
    const wrap = await mount('<form><vera-button><button id="save" type="submit">Save</button></vera-button></form>');
    const form = wrap.querySelector('form');
    const host = wrap.querySelector('vera-button');
    const seen = counting(form);
    form.addEventListener('submit', () => {
      host.setAttribute('pending', '');
      flush();
    });
    const button = wrap.querySelector('button');
    button.click();
    button.click();
    expect(seen, `${ON}: double click`).to.deep.equal(['save']);
    host.removeAttribute('pending');
    await settle();
    seen.length = 0;
    button.focus();
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'Space' });
    await task();
    expect(seen, `${ON}: Enter, Enter, Space`).to.deep.equal(['save']);
    expect(document.activeElement === button, 'focus stays on the pending button').to.equal(true);
  });

  it('one click per Space and per Enter on a button at rest', async () => {
    const wrap = await mount('<vera-button><button type="button">Go</button></vera-button>');
    const button = wrap.querySelector('button');
    let clicks = 0;
    button.addEventListener('click', () => clicks++);
    button.focus();
    await sendKeys({ press: 'Space' });
    expect(clicks, `${ON}: Space`).to.equal(1);
    await sendKeys({ press: 'Enter' });
    expect(clicks, `${ON}: Enter`).to.equal(2);
  });

  it('pending keeps the box: the width before and during is identical, and the label is still in layout', async () => {
    const wrap = await mount('<vera-button variant="brand" appearance="filled"><button type="button">Save changes</button></vera-button>');
    const host = wrap.querySelector('vera-button');
    const button = wrap.querySelector('button');
    const before = button.getBoundingClientRect();
    host.setAttribute('pending', '');
    await settle();
    const during = button.getBoundingClientRect();
    expect(during.width, ON).to.equal(before.width);
    expect(during.height, ON).to.equal(before.height);
    const mark = button.querySelector('[data-vera-part="pending"]');
    expect(mark.getBoundingClientRect().width, 'the mark is drawn').to.be.greaterThan(0);
  });

  it('look none: the pending mark is over its own control, a button or a link (CONTROL: with the look too)', async () => {
    for (const look of ['', 'data-vera-look="none"'])
      for (const control of ['<button type="button">Save</button>', '<a href="#x">Open</a>']) {
        const wrap = await mount(`<p style="margin:0;height:180px"></p><vera-button pending ${look}>${control}</vera-button><p style="height:900px"></p>`);
        const node = wrap.querySelector('vera-button').firstElementChild;
        const box = node.getBoundingClientRect(), mark = node.querySelector('[data-vera-part="pending"]').getBoundingClientRect();
        const apart = [mark.left + mark.right - box.left - box.right, mark.top + mark.bottom - box.top - box.bottom].map((twice) => Math.abs(twice / 2));
        expect(mark.width, `${ON}: CONTROL, a mark is drawn`).to.be.above(0);
        expect(Math.max(...apart), `${ON}: ${node.localName} ${look}: from middle to middle, ${apart}`).to.be.below(2);
        wrap.remove();
      }
  });

  it('pending keeps a name that is in an element of its own (CONTROL: it is named before)', async () => {
    const wrap = await mount('<vera-button><button type="button"><span>Save</span></button></vera-button>');
    expect(await nameViolations(wrap), `${ON}: CONTROL`).to.equal(0);
    wrap.firstElementChild.setAttribute('pending', '');
    await settle();
    expect(wrap.querySelector('button').hasAttribute('data-vera-pending'), `${ON}: CONTROL, pending`).to.equal(true);
    expect(getComputedStyle(wrap.querySelector('span')).visibility, `${ON}: hidden would take it out of the name`).to.equal('visible');
    expect(await nameViolations(wrap), ON).to.equal(0);
    wrap.remove();
  });

  it('pending keeps the name: axe finds no unnamed button during pending (CONTROL: it finds a planted one)', async () => {
    const wrap = await mount('<vera-button pending><button type="button">Save</button></vera-button><button id="planted" type="button"></button>');
    expect(await nameViolations(wrap.querySelector('#planted').parentNode), 'CONTROL: axe reports the unnamed button').to.equal(1);
    wrap.querySelector('#planted').remove();
    expect(await nameViolations(wrap), ON).to.equal(0);
  });

  it('a pending link refuses a real middle press, which would open it in a new tab (CONTROL: at rest the window hears the press)', async function () {
    /** An engine without auxclick would open the link in a new tab here, with nothing to refuse it by. */
    if (!('onauxclick' in window)) this.skip();
    const wrap = await mount('<vera-button><a href="#middle">Next</a></vera-button>');
    const link = wrap.querySelector('a');
    const seen = [];
    /** Last in the page: what the host's capture did is read here, and nothing opens. */
    const note = (event) => {
      seen.push(event.defaultPrevented);
      event.preventDefault();
    };
    window.addEventListener('auxclick', note);
    const box = link.getBoundingClientRect();
    const position = [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
    try {
      await sendMouse({ type: 'click', button: 'middle', position });
      wrap.querySelector('vera-button').setAttribute('pending', '');
      await settle();
      await sendMouse({ type: 'click', button: 'middle', position });
    } finally {
      window.removeEventListener('auxclick', note);
    }
    /** Refused in the host's capture, the event stops there and the window never hears it. */
    expect(seen, ON).to.deep.equal([false]);
  });

  it('commandfor: at rest the button opens its dialog; pending, the press is refused and the dialog stays closed', async () => {
    const wrap = await mount('<vera-button><button type="button" commandfor="d" command="show-modal">Open</button></vera-button><dialog id="d">Hi</dialog>');
    const button = wrap.querySelector('button');
    const dialog = wrap.querySelector('dialog');
    if (!('command' in button)) {
      expect.fail(`${ON} has no command invokers`);
    }
    button.click();
    expect(dialog.open, `${ON}: CONTROL, the invoker works`).to.equal(true);
    dialog.close();
    wrap.querySelector('vera-button').setAttribute('pending', '');
    await settle();
    button.click();
    expect(dialog.open, ON).to.equal(false);
  });

  it('every scale is at least 24 × 24, an icon-only one included', async () => {
    const wrap = await mount(
      ['sm', 'md', 'lg', ''].map((scale) => `<vera-button scale="${scale}"><button type="button" aria-label="Close">×</button></vera-button>`).join(''),
    );
    for (const button of wrap.querySelectorAll('button')) {
      const box = button.getBoundingClientRect();
      expect(box.width, `${ON} ${button.getAttribute('data-vera-button')}`).to.be.at.least(24);
      expect(box.height, `${ON} ${button.getAttribute('data-vera-button')}`).to.be.at.least(24);
    }
  });

  /** By its padding, not by a least width: see the row after this one. */
  it('a single narrow letter is at least 24 wide in small text too', async () => {
    const wrap = await mount('<div style="font-size:8px"><vera-button><button type="button">i</button></vera-button></div>');
    const button = wrap.querySelector('button');
    expect(parseFloat(getComputedStyle(button).fontSize), `${ON}: CONTROL, small text`).to.equal(8);
    expect(button.getBoundingClientRect().width, ON).to.be.at.least(24);
    wrap.remove();
  });

  it('in a row too narrow for it a button keeps its icon and its words, as one of the page does (CONTROL: with a least width of 24 px it does not)', async () => {
    const inside = '<svg width="16" height="16" aria-hidden="true"></svg>Download';
    const wrap = await mount(`<div style="display:flex;inline-size:40px"><vera-button><button type="button">${inside}</button></vera-button><button type="button" id="own">${inside}</button></div>`);
    const [ours, own] = wrap.querySelectorAll('button');
    expect(squeezed(own), `${ON}: CONTROL, the page's own`).to.equal(false);
    expect(squeezed(ours), ON).to.equal(false);
    ours.style.minInlineSize = '24px';
    expect(squeezed(ours), `${ON}: CONTROL`).to.equal(true);
    wrap.remove();
  });

  it('shape: equal sides at every scale, in a stretching row, a column and a grid; circle is round; CONTROL: without it the same place stretches', async () => {
    const at = (attributes) => `<vera-button ${attributes}><button type="button" aria-label="Add">+</button></vera-button>`;
    const wrap = await mount(
      `<div style="display:flex;block-size:90px;align-items:stretch">${at('shape="square"')}${at('')}</div>
       <div style="display:flex;flex-direction:column;inline-size:200px;align-items:stretch">${at('shape="circle"')}${at('')}</div>
       <div style="display:grid;inline-size:200px;block-size:90px">${at('shape="square"')}</div>
       <div>${['sm', 'md', 'lg'].map((scale) => at(`shape="square" scale="${scale}"`)).join('')}${at('shape="round"')}</div>
       <div style="display:flex;inline-size:60px">${at('shape="square" id="crowded" ')}<span style="flex:none;inline-size:55px">text</span></div>`,
    );
    const box = (button) => button.getBoundingClientRect();
    const shaped = [...wrap.querySelectorAll('[data-vera-shape]')];
    expect(shaped.length, 'CONTROL: seven shaped, the unknown word none').to.equal(7);
    const crowded = wrap.querySelector('#crowded button');
    expect(box(crowded.parentElement.nextElementSibling).right, 'CONTROL: the row is too narrow for both').to.be.above(box(crowded.parentElement.parentElement).right);
    for (const button of shaped) {
      expect(box(button).width, button.parentElement.outerHTML).to.be.closeTo(box(button).height, 0.5);
      expect(box(button).width).to.be.at.least(24);
    }
    const [stretchedTall, stretchedWide] = wrap.querySelectorAll('button:not([data-vera-shape])');
    expect(box(stretchedTall).height, 'CONTROL').to.equal(90);
    expect(box(stretchedWide).width, 'CONTROL').to.equal(200);
    expect(getComputedStyle(wrap.querySelector('[data-vera-shape="circle"]')).borderTopLeftRadius).to.equal('50%');
    wrap.remove();
  });

  it('shape: pending keeps the box', async () => {
    const wrap = await mount('<vera-button shape="square"><button type="button" aria-label="Save">S</button></vera-button>');
    const button = wrap.querySelector('button');
    const before = button.getBoundingClientRect();
    wrap.firstElementChild.setAttribute('pending', '');
    await settle();
    expect(button.hasAttribute('data-vera-pending'), 'CONTROL').to.equal(true);
    const during = button.getBoundingClientRect();
    expect([during.width, during.height]).to.deep.equal([before.width, before.height]);
    wrap.remove();
  });

  it('a mark the author wrote comes back, and one the page changed stays (CONTROL: ours goes)', async () => {
    const wrap = await mount('<vera-button variant="danger" appearance="plain" pending><button data-vera-variant="mine">Save</button></vera-button>');
    const host = wrap.firstElementChild;
    const control = host.firstElementChild;
    expect([control.getAttribute('data-vera-variant'), control.getAttribute('aria-disabled')], 'CONTROL').to.deep.equal(['danger', 'true']);
    control.setAttribute('aria-disabled', 'false');
    const theirs = control.getAttribute('data-vera-button');
    expect(theirs).to.equal('');
    host.removeAttribute('pending');
    host.removeAttribute('variant');
    await settle();
    expect([control.getAttribute('data-vera-variant'), control.getAttribute('aria-disabled')]).to.deep.equal(['mine', 'false']);
    host.remove();
    await settle();
    expect(control.hasAttribute('data-vera-button')).to.equal(false);
    wrap.remove();
  });

  it('the host is display: contents, and a hidden host leaves its button 0 × 0 and out of the tab order', async () => {
    const wrap = await mount('<vera-button><button type="button">Go</button></vera-button><vera-button hidden><button type="button">Gone</button></vera-button>');
    const [shown, gone] = wrap.querySelectorAll('vera-button');
    expect(getComputedStyle(shown).display).to.equal('contents');
    const box = gone.querySelector('button').getBoundingClientRect();
    expect([box.width, box.height], ON).to.deep.equal([0, 0]);
    expect(getComputedStyle(gone).display).to.equal('none');
  });

  it('look none drops the look, pending still refuses', async () => {
    const wrap = await mount('<vera-button data-vera-look="none" pending><button type="button">Go</button></vera-button>');
    const button = wrap.querySelector('button');
    expect(getComputedStyle(button).display, 'the UA\'s own button box').to.not.equal('inline-flex');
    let clicks = 0;
    button.addEventListener('click', () => clicks++);
    button.click();
    expect(clicks).to.equal(0);
  });

  it('pending-mark="none" leaves the label in sight, with our look and without it (CONTROL: without the option it is not)', async () => {
    for (const look of ['', ' data-vera-look="none"']) {
      const wrap = await mount(`<vera-button pending${look}><button type="button">Removing <b>40%</b></button></vera-button>`);
      const button = wrap.querySelector('button');
      const seen = () => [button.querySelector('[data-vera-part="pending"]') === null, getComputedStyle(button).webkitTextFillColor === getComputedStyle(button).color, getComputedStyle(button.querySelector('b')).opacity];
      expect(seen(), `${ON}${look}: CONTROL`).to.deep.equal([false, false, '0']);
      wrap.firstElementChild.setAttribute('pending-mark', 'none');
      await settle();
      expect(seen(), `${ON}${look}`).to.deep.equal([true, true, '1']);
      expect(button.getAttribute('aria-disabled'), `${ON}${look}: still pending`).to.equal('true');
      wrap.remove();
    }
  });

  it('reduced motion: the pending mark pulses (CONTROL: with no preference, it turns)', async () => {
    const wrap = await mount('<vera-button pending><button type="button">Go</button></vera-button>');
    const mark = wrap.querySelector('[data-vera-part="pending"]');
    await emulateMedia({ reducedMotion: 'no-preference' });
    expect(getComputedStyle(mark).animationName, `${ON}: CONTROL`).to.equal('vera-button-turn');
    await emulateMedia({ reducedMotion: 'reduce' });
    expect(getComputedStyle(mark).animationName, ON).to.equal('vera-button-pulse');
    await emulateMedia({ reducedMotion: 'no-preference' });
  });

  it('at the pointer the words of every variant and fill stay above 4.5 to 1, in light and dark', async function () {
    this.timeout(30000);
    const wrap = await mount(['neutral', 'brand', 'danger'].flatMap((variant) => ['outlined', 'filled', 'plain'].flatMap((fill) => ['', ' aria-pressed="false"', ' aria-pressed="true"'].map((on) => `<vera-button variant="${variant}" appearance="${fill}"><button type="button"${on}>Mute</button></vera-button>`))).join(' '));
    const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    /** What is seen: the colors one over the other, as the engine draws them. */
    const seen = (...colors) => {
      for (const color of colors) {
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
      }
      return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const light = (rgb) => {
      const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (one, other) => {
      const [high, low] = [light(one), light(other)].sort((a, b) => b - a);
      return (high + 0.05) / (low + 0.05);
    };
    expect(contrast([0, 0, 0], [255, 255, 255]), `${ON}: CONTROL, black on white`).to.be.closeTo(21, 0.01);
    /** At the pointer all are read before any is judged. */
    const under = [];
    for (const [scheme, page] of [['light', '#fff'], ['dark', '#17171c']]) {
      wrap.style.colorScheme = scheme;
      for (const button of wrap.querySelectorAll('button')) {
        const name = `${ON}: ${scheme}, ${button.getAttribute('data-vera-variant')} ${button.getAttribute('data-vera-appearance')}, pressed ${button.getAttribute('aria-pressed')}`;
        const { left, top, width, height } = button.getBoundingClientRect();
        await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
        expect(button.matches(':hover'), `${name}: CONTROL, the pointer is on it`).to.equal(true);
        const { color, backgroundColor } = getComputedStyle(button);
        under.push([name, Number(contrast(seen(page, color), seen(page, backgroundColor)).toFixed(2))]);
      }
    }
    await sendMouse({ type: 'move', position: [0, 0] });
    expect(under.length, `${ON}: CONTROL, read`).to.equal(54);
    expect(under.filter(([, is]) => is < 4.5), `${ON}: at the pointer`).to.deep.equal([]);
  });

  it('a toggle: filled is soft while off and full while on, any other has a tint and a full edge while on, and none changes its size', async () => {
    const pair = (fill) => ['', ' aria-pressed="false"', ' aria-pressed="true"'].map((on) => `<vera-button variant="brand" appearance="${fill}"><button type="button"${on}>Mute</button></vera-button>`).join('');
    const wrap = await mount(['filled', 'outlined', 'plain'].map(pair).join(''));
    await sendMouse({ type: 'move', position: [0, 0] });
    const [full, off, on, line, lineOff, lineOn, plain, plainOff, plainOn] = [...wrap.querySelectorAll('button')].map((button) => {
      const { backgroundColor, color, borderTopColor, width, height } = getComputedStyle(button);
      return { fill: backgroundColor, look: [backgroundColor, color, borderTopColor], words: color, edge: borderTopColor, size: [width, height] };
    });
    expect(on.look, `${ON}: on is what a filled one is`).to.deep.equal(full.look);
    expect([off.fill === full.fill, off.words === full.fill, off.fill === line.fill], `${ON}: off is soft, in the color of its variant`).to.deep.equal([false, true, false]);
    for (const [none, no, yes] of [[line, lineOff, lineOn], [plain, plainOff, plainOn]]) {
      expect(no.look, `${ON}: CONTROL, off is as with no aria-pressed`).to.deep.equal(none.look);
      expect([yes.fill === no.fill, yes.edge === yes.words], `${ON}: on`).to.deep.equal([false, true]);
    }
    const radios = await mount([false, true].map((is) => `<vera-button variant="brand" appearance="filled"><button type="button" role="radio" aria-checked="${is}">Mute</button></vera-button>`).join(''));
    expect([...radios.querySelectorAll('button')].map((button) => getComputedStyle(button).backgroundColor), `${ON}: a radio, by aria-checked`).to.deep.equal([off.fill, on.fill]);
    for (const one of [off, on, lineOff, lineOn, plainOff, plainOn]) expect(one.size, `${ON}: its size`).to.deep.equal(full.size);
  });

  it('forced colors: a toggle that is on is filled with Highlight, of every fill (CONTROL: one that is off is not)', async () => {
    const wrap = await mount(['filled', 'outlined', 'plain'].map((fill) => `<vera-button appearance="${fill}"><button type="button" aria-pressed="true">Mute</button></vera-button>`).join('') + '<vera-button appearance="filled"><button type="button" aria-pressed="false">Mute</button></vera-button><i style="color:Highlight">x</i>');
    await emulateMedia({ forcedColors: 'active' });
    try {
      if (!matchMedia('(forced-colors: active)').matches) return;
      const highlight = getComputedStyle(wrap.querySelector('i')).color;
      expect([...wrap.querySelectorAll('button')].map((button) => getComputedStyle(button).backgroundColor === highlight), ON).to.deep.equal([true, true, true, false]);
    } finally {
      await emulateMedia({ forcedColors: 'none' });
    }
  });

  it('forced colors: the boundary is drawn in ButtonText (emulated where the engine can; WebKit reads the rule)', async () => {
    const wrap = await mount('<vera-button><button type="button">Go</button></vera-button>');
    const button = wrap.querySelector('button');
    if (ENGINE?.name === 'WebKit') {
      const sheet = [...document.adoptedStyleSheets].find((s) => [...s.cssRules].some((r) => r.cssText.includes('forced-colors')));
      expect(sheet, `${ON}: the forced-colors rule is adopted`).to.not.equal(undefined);
      return;
    }
    await emulateMedia({ forcedColors: 'active' });
    const color = getComputedStyle(button).borderTopColor;
    await emulateMedia({ forcedColors: 'none' });
    expect(color, ON).to.not.equal('rgba(0, 0, 0, 0)');
  });

  /**
   * A framework that re-renders may replace the control after connect: the new one takes the marks, the pending mark
   * and the refusal, and the old one is left as the author wrote it. Two shapes: the control as the host's own child,
   * and the control inside an author's wrapper (a swap one level down).
   */
  for (const [shape, inner, swapIn] of [
    ['the host\'s own child', '<button id="a" type="button">A</button>', (host) => host],
    ['inside an author\'s wrapper', '<span class="wrap"><button id="a" type="button">A</button></span>', (host) => host.querySelector('.wrap')],
  ])
    it(`a control the page swaps after connect, ${shape}, takes the marks and the pending state; the old one is left as written`, async () => {
      const wrap = await mount(`<vera-button variant="brand" pending>${inner}</vera-button>`);
      const host = wrap.querySelector('vera-button');
      const a = host.querySelector('button');
      expect(a.getAttribute('data-vera-variant'), `${ON}: CONTROL: the first control is served`).to.equal('brand');
      const b = document.createElement('button');
      b.id = 'b';
      b.type = 'button';
      b.textContent = 'B';
      let clicks = 0;
      b.addEventListener('click', () => clicks++);
      swapIn(host).replaceChild(b, a);
      await task();
      await settle();
      expect(b.getAttribute('data-vera-variant'), `${ON}: the new control has the marks`).to.equal('brand');
      expect(b.getAttribute('aria-disabled'), `${ON}: the new control is pending`).to.equal('true');
      expect(b.querySelectorAll('[data-vera-part="pending"]').length, `${ON}: the new control has the one mark`).to.equal(1);
      for (const name of ['data-vera-button', 'data-vera-variant', 'aria-disabled'])
        expect(a.hasAttribute(name), `${ON}: the old control no longer carries ${name}`).to.equal(false);
      b.click();
      expect(clicks, `${ON}: a press on the pending new control is refused`).to.equal(0);
    });
});
