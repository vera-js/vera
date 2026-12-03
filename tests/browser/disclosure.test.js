/**
 * **@vera-components/disclosure in the engines**: the look on marked `<details>` only, the accordion's one open at a time by the
 * platform's `name`, the engine's own marker gone, a focus ring, and the height moving where the engine can move it and
 * never under reduced motion.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/disclosure/dist/development/vera-disclosure.js';
import { ON } from './engine.js';
import { until } from './until.js';

const KEY = '_$veraDisclosureLook$';
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  await emulateMedia({ reducedMotion: 'no-preference' });
});
const place = async (markup) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = markup;
  made.push(box);
  await frame();
  return [...box.querySelectorAll('details')];
};
const one = (attributes, open = '') => `<details ${attributes} ${open}><summary>Title</summary><p style="block-size:200px;margin:0">Body</p></details>`;
const style = (node, pseudo) => getComputedStyle(node, pseudo);

it('the sheet is adopted into the document on import and into a shadow root by adopt, once', async () => {
  expect(document[KEY], `${ON}: CONTROL`).to.be.an.instanceof(CSSStyleSheet);
  const root = document.createElement('div').attachShadow({ mode: 'open' });
  expect(root.adoptedStyleSheets.length, 'CONTROL: none yet').to.equal(0);
  adopt(root);
  adopt(root);
  expect(root.adoptedStyleSheets.length).to.equal(1);
});

it('an accordion whose first details is hidden draws no line over the one that shows first (CONTROL: shown, the second has one)', async () => {
  const [first, second] = await place('<div data-vera-accordion><details><summary>A</summary></details><details><summary>B</summary></details></div>');
  expect(style(second).borderBlockStartWidth, `${ON}: CONTROL`).to.equal('1px');
  first.hidden = true;
  expect(style(second).borderBlockStartWidth, ON).to.equal('0px');
});

it('styles a marked details and an accordion\'s direct ones; an unmarked one, a nested one and look none are the page\'s (CONTROL: they differ)', async () => {
  const [marked, plain, none] = await place(one('data-vera-disclosure') + one('') + one('data-vera-disclosure data-vera-look="none"'));
  const chevron = (details) => style(details.firstElementChild, '::after').content;
  expect(chevron(plain), `${ON}: CONTROL, unmarked`).to.equal('none');
  expect(chevron(marked), `${ON}: marked`).to.equal('""');
  expect(chevron(none), `${ON}: look none`).to.equal('none');
  const [direct, nested] = await place(`<div data-vera-accordion><details open><summary>A</summary><details open><summary>B</summary></details></details></div>`);
  expect(chevron(direct), `${ON}: the accordion's own`).to.equal('""');
  expect(chevron(nested), `${ON}: a details inside a panel`).to.equal('none');
  const [off] = await place(`<div data-vera-accordion data-vera-look="none">${one('')}</div>`);
  expect(chevron(off), `${ON}: look none on the accordion`).to.equal('none');
});

it('the engine\'s marker is gone, the summary is at least 24px tall, and a key press shows a ring', async () => {
  const [details] = await place(`<button id="first">first</button>${one('data-vera-disclosure')}`);
  const summary = details.firstElementChild;
  expect(style(summary).listStyleType, `${ON}: no marker`).to.equal('none');
  expect(summary.getBoundingClientRect().height, `${ON}: the target`).to.be.at.least(24);
  expect(style(summary).outlineStyle, `${ON}: CONTROL, no ring at rest`).to.equal('none');
  summary.focus();
  await sendKeys({ press: 'Enter' });
  expect(details.open, `${ON}: Enter opens it`).to.equal(true);
  expect(summary.matches(':focus-visible'), `${ON}: CONTROL`).to.equal(true);
  expect(style(summary).outlineStyle, `${ON}: the ring`).to.equal('solid');
});

it('an accordion whose details share a name keeps one open (CONTROL: without a name both stay open)', async () => {
  const press = async (details) => {
    const r = details.firstElementChild.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(r.left + 20), Math.round(r.top + r.height / 2)] });
  };
  for (const name of ['', 'name="faq"']) {
    const both = await place(`<div data-vera-accordion>${one(name)}${one(name)}</div>`);
    await press(both[1]);
    await until(() => both[1].open, `${ON}: the second opened`, 2000);
    await press(both[0]);
    await until(() => both[0].open, `${ON}: the first opened`, 2000);
    expect(both[1].open, `${ON}: ${name || 'CONTROL, no name'}`).to.equal(name === '');
    made.splice(0).forEach((node) => node.remove());
  }
});

it('the height moves where the engine can animate to auto and not under reduced motion; open, nothing is clipped', async () => {
  const can = CSS.supports('interpolate-size:allow-keywords') && CSS.supports('selector(::details-content)');
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await emulateMedia({ reducedMotion });
    const [details] = await place(one('data-vera-disclosure'));
    const closed = details.getBoundingClientRect().height;
    details.open = true;
    const first = details.getBoundingClientRect().height;
    await until(() => Math.abs(details.getBoundingClientRect().height - closed - 200) <= 1, `${ON}: CONTROL, it opened to its content`, 2000);
    const full = details.getBoundingClientRect().height;
    if (can && reducedMotion === 'no-preference') expect(first, `${ON}: it starts closed and moves`).to.be.below(full - 50);
    else expect(first, `${ON}: ${reducedMotion}, at once`).to.be.closeTo(full, 1);
    if (can) await until(() => style(details, '::details-content').overflowY === 'visible', `${ON}: ${reducedMotion}, nothing is clipped once settled`, 2000);
    made.splice(0).forEach((node) => node.remove());
  }
});

it('while the height moves the content is clipped, opening and closing, and a paragraph\'s own margins make no jump (CONTROL: the height is between its ends)', async function () {
  if (!(CSS.supports('interpolate-size:allow-keywords') && CSS.supports('selector(::details-content)'))) return this.skip();
  const [details] = await place('<details data-vera-disclosure><summary>Title</summary><p>One paragraph, with the margins the engine gives it.</p></details>');
  details.id = 'moves';
  const height = () => details.getBoundingClientRect().height;
  const content = () => style(details, '::details-content');
  /** `getAnimations` does not list this pseudo-element's, so a place in the move is reached by the element's own times: a thousand times as long, begun `ms` in. */
  const rule = document.head.appendChild(document.createElement('style'));
  made.push(rule);
  const say = (text) => (rule.textContent = `#moves::details-content{${text}}`);
  const still = (open) => {
    say('transition:none!important');
    details.open = open;
    return height();
  };
  const at = (open, ms) => {
    still(open);
    rule.textContent = '';
    const times = (name) => content()[name].split(',').map((time) => parseFloat(time) * (/ms$/.test(time) ? 1 : 1000));
    const [durations, delays] = [times('transitionDuration'), times('transitionDelay')];
    still(!open);
    say(`transition-duration:${durations.map((time) => `${time}s`)}!important;transition-delay:${delays.map((time) => `${time - ms}s`)}!important`);
    details.open = open;
    return { height: height(), overflow: content().overflowY };
  };
  const closed = still(false);
  const open = still(true);
  expect(open, `${ON}: CONTROL, it has a height`).to.be.above(closed + 10);
  const opening = [1, 40, 120, 159].map((ms) => at(true, ms));
  expect(opening[1].height, `${ON}: CONTROL, moving`).to.be.within(closed + 1, open - 1);
  expect(opening[0].height, `${ON}: no jump at the start`).to.be.closeTo(closed, 1);
  expect(opening[3].height, `${ON}: no jump at the end`).to.be.closeTo(open, 2);
  expect(opening.map((read) => read.overflow), `${ON}: clipped while it opens`).to.deep.equal(['clip', 'clip', 'clip', 'clip']);
  expect(at(true, 161).overflow, `${ON}: CONTROL, and not after`).to.equal('visible');
  const closing = [1, 40, 120].map((ms) => at(false, ms));
  /** Playwright's WebKit 27.2 on Windows closes at once: the height is the closed one at the first read. */
  if (!ON.startsWith('WebKit')) expect(closing[1].height, `${ON}: CONTROL, moving back`).to.be.within(closed + 1, open - 1);
  expect(closing.map((read) => read.overflow), `${ON}: and while it closes`).to.deep.equal(['clip', 'clip', 'clip']);
});
