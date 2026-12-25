/**
 * **<vera-radio-group> on real engines**: the keys an engine lacks (WebKit stops at the ends and ignores right to left), one
 * `input` and `change` per move with the native move stopped, read-only and clearing by real presses, a form's own submit and
 * reset, the pill on its segment, the looks in forced colors, and the names assistive technology reads.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/radio-group';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

/** What a screen reader is given is not read here (`a11ySnapshot` is gone from Playwright): the references are, and axe's rules. */
await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});
const audit = async (node) => (await globalThis.axe.run(node, { resultTypes: ['violations'] })).violations.map(({ id: rule }) => rule);

wire([renderer]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const radio = (v, rest = '', text = v) => `<label><input type="radio" id="${v}" name="plan" value="${v}" ${rest}> ${text}</label>`;
const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const mount = async (attributes = '', inner = `<legend>Plan</legend>${radio('a')}${radio('b', 'checked')}${radio('c')}`) => {
  const form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `<button type="button" id="before">before</button><vera-radio-group ${attributes}><fieldset>${inner}</fieldset></vera-radio-group>`;
  made.push(form);
  await frame();
  return form.querySelector('vera-radio-group');
};
const id = (v) => document.getElementById(v);
const chosen = (el) => el.querySelector('input:checked')?.id ?? null;
const heard = (el) => {
  const log = [];
  for (const type of ['input', 'change']) el.addEventListener(type, (event) => log.push(`${type}:${event.target.id}`));
  return log;
};
const center = (node) => {
  const r = node.getBoundingClientRect();
  return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });

it('the arrows wrap past both ends, focus goes with the choice, and each move fires input and change once', async () => {
  const el = await mount();
  const log = heard(el);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(el), `${ON}: CONTROL, forward`).to.equal('c');
  await sendKeys({ press: 'ArrowDown' });
  expect([chosen(el), document.activeElement.id], `${ON}: past the end`).to.deep.equal(['a', 'a']);
  await sendKeys({ press: 'ArrowUp' });
  expect([chosen(el), document.activeElement.id], `${ON}: past the start`).to.deep.equal(['c', 'c']);
  await sendKeys({ press: 'Home' });
  expect(chosen(el), `${ON}: Home`).to.equal('a');
  await sendKeys({ press: 'End' });
  expect(chosen(el), `${ON}: End`).to.equal('c');
  expect(log, `${ON}: once each`).to.deep.equal(['c', 'a', 'c', 'a', 'c'].flatMap((v) => [`input:${v}`, `change:${v}`]));
});

it('right to left, ArrowLeft goes forward (CONTROL: left to right it goes back)', async () => {
  const el = await mount();
  id('b').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(chosen(el), `${ON}: CONTROL`).to.equal('a');
  el.setAttribute('dir', 'rtl');
  await sendKeys({ press: 'ArrowLeft' });
  expect(chosen(el), `${ON}: right to left`).to.equal('b');
});

it('an only enabled radio is not checked by an arrow (Firefox would), and a disabled one is passed over', async () => {
  const only = await mount('', `<legend>P</legend>${radio('a', 'disabled')}${radio('b')}`);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(only), `${ON}: alone`).to.equal(null);
  made.splice(0).forEach((node) => node.remove());
  const el = await mount('', `<legend>P</legend>${radio('a', 'checked')}${radio('b', 'disabled')}${radio('c')}`);
  id('a').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(el), `${ON}: over the disabled one`).to.equal('c');
});

it('readonly: an arrow moves focus and not the choice; a press and a label change nothing; the value is still submitted (CONTROL: without it a press does)', async () => {
  const el = await mount('readonly');
  const log = heard(el);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect([document.activeElement.id, chosen(el)], `${ON}: the arrow`).to.deep.equal(['c', 'b']);
  await press(id('a'));
  await press(id('a').closest('label'));
  expect(chosen(el), `${ON}: presses`).to.equal('b');
  expect(log).to.deep.equal([]);
  expect(new FormData(el.closest('form')).get('plan'), `${ON}: submitted`).to.equal('b');
  el.removeAttribute('readonly');
  await press(id('a'));
  expect(chosen(el), `${ON}: CONTROL`).to.equal('a');
});

it('Space and Enter on the chosen one fire no input and no change, and a key listener that finds it chosen hears both (CONTROL: Space on another chooses it, and is not one of them)', async () => {
  const el = await mount();
  const log = heard(el);
  const again = [];
  el.addEventListener('keydown', (event) => {
    if ((event.key === ' ' || event.key === 'Enter') && event.target.matches('input:checked')) again.push(`${event.key}${event.target.value}`);
  });
  el.closest('form').addEventListener('submit', (event) => event.preventDefault());
  id('b').focus();
  for (const press of ['Space', 'Enter']) await sendKeys({ press });
  await frame();
  expect([log, again, chosen(el)], ON).to.deep.equal([[], [' b', 'Enterb'], 'b']);
  id('c').focus();
  await sendKeys({ press: 'Space' });
  await until(() => chosen(el) === 'c', `${ON}: CONTROL, the other is chosen`, 2000);
  expect([log, again.length], `${ON}: CONTROL`).to.deep.equal([['input:c', 'change:c'], 2]);
});

it('deselect: a press on the chosen one, and Space on it, clear it with one input and one change (CONTROL: without the attribute neither does)', async () => {
  const el = await mount('deselect');
  const log = heard(el);
  await press(id('b'));
  await until(() => chosen(el) === null, `${ON}: the press cleared it`, 2000);
  expect(log.splice(0), `${ON}: once`).to.deep.equal(['input:b', 'change:b']);
  await press(id('b'));
  await until(() => log.length === 2, `${ON}: the next press was told`, 2000);
  await frame();
  await frame();
  expect(chosen(el), `${ON}: and the next press chooses it`).to.equal('b');
  log.length = 0;
  id('b').focus();
  await sendKeys({ press: 'Space' });
  await until(() => chosen(el) === null && log.length >= 2, `${ON}: Space cleared it`, 2000);
  expect(log, `${ON}: Space, once`).to.deep.equal(['input:b', 'change:b']);
  el.removeAttribute('deselect');
  id('b').checked = true;
  await press(id('b'));
  await sendKeys({ press: 'Space' });
  await frame();
  await frame();
  expect(chosen(el), `${ON}: CONTROL`).to.equal('b');
});

it('the form is the platform\'s: submit, reset and a disabled fieldset; a failed check marks the group until a choice', async () => {
  const el = await mount('', `<legend>P</legend>${radio('a', 'required')}${radio('b')}`);
  const form = el.closest('form');
  const fieldset = el.querySelector('fieldset');
  expect(form.checkValidity(), `${ON}: CONTROL, required and empty`).to.equal(false);
  expect(fieldset.getAttribute('aria-invalid')).to.equal('true');
  await press(id('b'));
  expect(fieldset.hasAttribute('aria-invalid'), `${ON}: chosen`).to.equal(false);
  expect(new FormData(form).get('plan')).to.equal('b');
  form.reset();
  expect(chosen(el), `${ON}: reset`).to.equal(null);
  fieldset.disabled = true;
  await press(id('b'));
  expect(chosen(el), `${ON}: a disabled fieldset`).to.equal(null);
});

it('the names: the group by its legend, a card by its title alone, with the description beside it', async () => {
  const el = await mount('appearance="card"', `<legend>Plan</legend>${radio('a', '', '<b data-vera-part="title">Pro</b><span data-vera-part="description">For teams</span>')}`);
  const text = (name) => document.getElementById(id('a').getAttribute(name))?.textContent;
  expect([text('aria-labelledby'), text('aria-describedby')], `${ON}: the card's name and description`).to.deep.equal(['Pro', 'For teams']);
  expect(await audit(el), `${ON}: axe`).to.deep.equal([]);
  const bare = document.body.appendChild(document.createElement('input'));
  bare.type = 'radio';
  made.push(bare);
  expect(await audit(bare), `${ON}: CONTROL, axe reports a radio with no name`).to.include('label');
});

it('segmented: the pill, or the segment\'s own fill, is on the chosen one, in a page with two groups', async () => {
  await mount('appearance="segmented"', `<legend>P</legend>${radio('a', 'checked')}${radio('b')}${radio('c')}`);
  const second = await mount('appearance="segmented"', '<legend>Q</legend><label><input type="radio" name="q" id="q1" checked> Q one</label><label><input type="radio" name="q" id="q2"> Q two, longer</label>');
  for (const [el, one, two] of [[document.querySelector('vera-radio-group'), 'a', 'c'], [second, 'q1', 'q2']]) {
    const fieldset = el.querySelector('fieldset');
    for (const v of [one, two]) {
      await press(id(v));
      await frame();
      await Promise.all(document.getAnimations().map(({ finished }) => finished.catch(() => {})));
      await frame();
      const label = id(v).closest('label');
      const after = getComputedStyle(fieldset, '::after');
      if (CSS.supports('anchor-scope:--a') && CSS.supports('top:anchor(top)')) {
        const box = fieldset.getBoundingClientRect();
        const want = label.getBoundingClientRect();
        expect(Math.abs(parseFloat(after.width) - want.width), `${ON}: ${v}, the pill's width ${after.width} against ${want.width}`).to.be.below(1.5);
        expect(Math.abs(parseFloat(after.left) + fieldset.clientLeft - (want.left - box.left)), `${ON}: ${v}, across`).to.be.below(1.5);
      } else expect(getComputedStyle(label).backgroundColor, `${ON}: ${v} fills itself`).to.not.equal('rgba(0, 0, 0, 0)');
    }
  }
});

it('segmented: the pill slides for a press on a label and for an arrow key; a group nobody uses has no transition, and a choice by script moves the pill at once', async () => {
  if (!(CSS.supports('anchor-scope:--a') && CSS.supports('top:anchor(top)'))) return;
  const el = await mount('appearance="segmented"', `<legend>P</legend>${radio('a', 'checked')}${radio('b')}${radio('c')}`);
  const fieldset = el.querySelector('fieldset');
  const lasts = () => getComputedStyle(fieldset, '::after').transitionDuration;
  const left = () => parseFloat(getComputedStyle(fieldset, '::after').left);
  const ended = async () => {
    await Promise.all(document.getAnimations().map(({ finished }) => finished.catch(() => {})));
    await frame();
  };
  await sendMouse({ type: 'move', position: [innerWidth - 5, innerHeight - 5] });
  await until(() => lasts() === '0s', () => `${ON}: none at rest (${lasts()})`, 2000);
  const first = left();
  id('c').checked = true;
  await frame();
  const last = left();
  expect(last > first + 10, `${ON}: by script, there in one step (${first} to ${last})`).to.equal(true);
  const moved = [];
  const watch = (event) => moved.push(`${event.type} ${event.pseudoElement}`);
  el.addEventListener('transitionrun', watch);
  await press(id('a').closest('label'));
  await until(() => chosen(el) === 'a' && Math.abs(left() - first) < 1, () => `${ON}: by a press (${left()})`, 2000);
  const byPress = moved.splice(0);
  await ended();
  await sendMouse({ type: 'move', position: [innerWidth - 5, innerHeight - 5] });
  id('a').focus();
  await until(() => lasts() === '0.16s', () => `${ON}: on while the focus is in it (${lasts()})`, 2000);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => chosen(el) === 'b' && left() > first + 10, () => `${ON}: by an arrow key (${left()})`, 2000);
  await ended();
  /** Firefox and WebKit place the pill and do not animate it, with the old rule and with this one (docs/BROWSER-LEDGER.md). */
  if (ENGINE.name === 'Chromium') expect([byPress.includes('transitionrun ::after'), moved.includes('transitionrun ::after')], `${ON}: it slid (${byPress}; ${moved})`).to.deep.equal([true, true]);
});

it('drawn looks: the radio covers its label, at least 24px each way; look none leaves the engine\'s own (CONTROL)', async () => {
  for (const appearance of ['segmented', 'button', 'card']) {
    const el = await mount(`appearance="${appearance}"`);
    const label = id('a').closest('label').getBoundingClientRect();
    const input = id('a').getBoundingClientRect();
    expect(getComputedStyle(id('a')).opacity, `${ON}: ${appearance}`).to.equal('0');
    expect(Math.min(label.width, label.height), `${ON}: ${appearance}, the target`).to.be.at.least(24);
    expect(input.width, `${ON}: ${appearance}, the radio is as wide as its label's inside`).to.be.at.least(label.width - 3);
    el.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(id('a')).opacity, `${ON}: CONTROL, ${appearance} with look none`).to.equal('1');
    made.splice(0).forEach((node) => node.remove());
  }
});

const stars = (chosenAt) => `<legend>R</legend>${[1, 2, 3, 4, 5].map((n) => radio(`s${n}`, n === chosenAt ? 'checked' : '', `${n} stars`)).join('')}`;
/** How many glyphs are filled: the inner shape has the edge's color, where an empty one has the surface's. */
const filled = () =>
  [1, 2, 3, 4, 5].filter((n) => {
    const label = id(`s${n}`).closest('label');
    return getComputedStyle(label, '::after').backgroundColor === getComputedStyle(label, '::before').backgroundColor;
  });

it('rating: filled up to the choice, none when none is chosen; the labels touch, each is at least 24px, and each radio is named by its words', async () => {
  await mount('appearance="rating"', stars(0));
  expect(filled(), `${ON}: none chosen`).to.deep.equal([]);
  id('s3').checked = true;
  expect(filled(), `${ON}: three`).to.deep.equal([1, 2, 3]);
  const boxes = [1, 2, 3, 4, 5].map((n) => id(`s${n}`).closest('label').getBoundingClientRect());
  for (const [i, box] of boxes.entries()) {
    expect(Math.min(box.width, box.height), `${ON}: star ${i + 1}, the target`).to.be.at.least(24);
    if (i > 0) expect(Math.abs(box.left - boxes[i - 1].right), `${ON}: no gap before star ${i + 1}`).to.be.below(0.1);
  }
  expect([1, 2, 3, 4, 5].map((n) => id(`s${n}`).labels[0].textContent.trim()), `${ON}: the names`).to.deep.equal([1, 2, 3, 4, 5].map((n) => `${n} stars`));
});

it('rating: the pointer previews what a press would choose, fewer or more, and leaving puts the choice back; readonly previews nothing (CONTROL: the pointer is on the star)', async function () {
  if (!matchMedia('(hover:hover)').matches) return this.skip();
  const el = await mount('appearance="rating"', stars(4));
  expect(filled(), `${ON}: CONTROL, four chosen`).to.deep.equal([1, 2, 3, 4]);
  await sendMouse({ type: 'move', position: center(id('s2')) });
  expect(id('s2').closest('label').matches(':hover'), `${ON}: CONTROL, on the second`).to.equal(true);
  expect(filled(), `${ON}: fewer`).to.deep.equal([1, 2]);
  await sendMouse({ type: 'move', position: center(id('s5')) });
  expect(filled(), `${ON}: more`).to.deep.equal([1, 2, 3, 4, 5]);
  el.setAttribute('readonly', '');
  expect(filled(), `${ON}: readonly`).to.deep.equal([1, 2, 3, 4]);
  el.removeAttribute('readonly');
  await sendMouse({ type: 'move', position: [1, 1] });
  expect(filled(), `${ON}: the pointer left`).to.deep.equal([1, 2, 3, 4]);
  expect(chosen(el), `${ON}: the choice never moved`).to.equal('s4');
});

it('rating: the keyboard\'s choice shows under a resting pointer, with a focus ring on the label (CONTROL: before the key the pointer previewed)', async function () {
  if (!matchMedia('(hover:hover)').matches) return this.skip();
  await mount('appearance="rating"', stars(1));
  await sendMouse({ type: 'move', position: center(id('s5')) });
  expect(filled().length, `${ON}: CONTROL, previewing`).to.equal(5);
  id('s1').focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(id('s2').matches(':focus-visible'), `${ON}: CONTROL, focus is visible`).to.equal(true);
  expect(filled(), `${ON}: the keyboard's`).to.deep.equal([1, 2]);
  expect(getComputedStyle(id('s2').closest('label')).outlineStyle, `${ON}: the ring`).to.equal('solid');
  await sendMouse({ type: 'move', position: [1, 1] });
});

it('forced colors: the chosen one has a border the others do not, in each drawn look (CONTROL: forced colors are on)', async function () {
  await emulateMedia({ forcedColors: 'active' });
  try {
    if (!matchMedia('(forced-colors:active)').matches) return this.skip();
    for (const appearance of ['segmented', 'button', 'card']) {
      await mount(`appearance="${appearance}"`);
      const edge = (v) => getComputedStyle(id(v).closest('label')).borderTopColor;
      expect(edge('b'), `${ON}: ${appearance}`).to.not.equal(edge('a'));
      made.splice(0).forEach((node) => node.remove());
    }
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});

it('radio-group: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<vera-radio-group appearance="button"><fieldset><legend>P</legend><label><input type="radio" name="h"> a</label></fieldset></vera-radio-group>', 'vera-radio-group'],
    ['<vera-radio-group appearance="button"><fieldset><legend>P</legend><label><input type="radio" name="h"> a</label></fieldset></vera-radio-group>', 'fieldset'],
    ['<vera-radio-group appearance="button"><fieldset><legend>P</legend><label><input type="radio" name="h"> a</label></fieldset></vera-radio-group>', 'label'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});
