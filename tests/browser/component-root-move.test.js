/**
 * **A component moved in ONE step to another root of the same document keeps its look.** A one-step move is kept (no
 * teardown, no second setup), so whatever put the component's sheet into its old root must put it into the new one: a
 * shadow root sees only the sheets it adopts itself. Read in every direction, on two components that adopt their own
 * sheet, as the computed style of the component's own part; then on light components of `@verajs/styles`.
 *
 * **Every move is asserted in the same task**, with no wait: core makes its call inside the platform's own reaction, so a
 * row that needed a later task would show a frame without the look.
 */
import { wire, define, init, html, signal, computed, effect, flush } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { styles, css } from '../../packages/styles/dist/development/vera-styles.js';
import { adoptOwnSheet } from '../../packages/components-utils/dist/development/vera-components-utils.js';
import { hmr } from '../../packages/hmr/dist/development/vera-hmr.js';
import '../../packages/components/kbd/dist/development/vera-kbd.js';
import '../../packages/components/checkbox/dist/development/vera-checkbox.js';
import '../../packages/components/switch/dist/development/vera-switch.js';
import '../../packages/components/input/dist/development/vera-input.js';
import { stepper } from '../../packages/components/input/dist/development/vera-input-stepper.js';
import { expect } from '@esm-bundle/chai';
import { frames } from './until.js';

wire([renderer, styles]);
const look = (node) => {
  const s = getComputedStyle(node);
  return [s.display, s.appearance, s.borderInlineStartWidth, s.paddingInlineStart, s.inlineSize].join('/');
};
const KINDS = {
  kbd: ['<vera-kbd keys="Esc"></vera-kbd>', (host) => host.querySelector('[data-vera-part="key"]')],
  checkbox: ['<vera-checkbox><label><input type="checkbox"> A</label></vera-checkbox>', (host) => host.querySelector('input')],
};
const page = () => document.body.appendChild(document.createElement('div'));
const shadow = () => page().attachShadow({ mode: 'open' });
/** First the direction into the page, while the page itself has never held the sheet: once it has, that one passes whatever core does. */
const DIRECTIONS = [
  ['shadow root to page', shadow, page],
  ['page to shadow root', page, shadow],
  ['shadow root to another', shadow, shadow],
];

const mounted = async (root, markup) => {
  const box = root.appendChild(document.createElement('div'));
  box.innerHTML = markup;
  flush();
  await frames(2);
  return box.firstElementChild;
};

for (const [name, [markup, part]] of Object.entries(KINDS)) {
  it(`${name}: a one-step move to another root keeps its look, in every direction`, async () => {
    const want = look(part(await mounted(shadow(), markup)));
    const bare = document.createElement('input');
    bare.type = 'checkbox';
    page().append(bare);
    if (name === 'checkbox') expect(want, 'CONTROL: the look is not the platform default').to.not.equal(look(bare));
    for (const [direction, from, to] of DIRECTIONS) {
      const host = await mounted(from(), markup);
      expect(look(part(host)), `CONTROL: ${direction}, before the move`).to.equal(want);
      to().append(host);
      expect(look(part(host)), direction).to.equal(want);
    }
  });
}

it('a plain checkbox moved on a page that has used a switch keeps the checkbox look', async () => {
  const [markup, part] = KINDS.checkbox;
  const from = shadow();
  const sw = await mounted(from, '<vera-switch><label><input type="checkbox"> Wi-Fi</label></vera-switch>');
  const host = await mounted(from, markup);
  const want = look(part(host));
  expect(want, 'CONTROL: the two looks differ').to.not.equal(look(sw.querySelector('input')));
  const to = shadow();
  to.append(host);
  expect([look(part(host)), to.adoptedStyleSheets.length]).to.deep.equal([want, 1]);
  to.append(sw);
  expect([look(part(host)), to.adoptedStyleSheets.length], 'the switch beside it').to.deep.equal([want, 2]);
});

it("a text input moved after a number input had the stepper: the stepper's sheet goes with it, and changes nothing", async () => {
  wire([stepper]);
  const from = shadow();
  const number = await mounted(from, '<vera-input><input type="number"></vera-input>');
  expect(number.querySelector('[data-vera-part="stepper"]'), 'CONTROL: the stepper is served').to.not.equal(null);
  const text = await mounted(from, '<vera-input><input type="text"></vera-input>');
  const all = () => JSON.stringify([text, text.querySelector('input')].map((n) => [...getComputedStyle(n)].map((p) => [p, getComputedStyle(n).getPropertyValue(p)])));
  const want = all();
  const to = shadow();
  to.append(text);
  expect(to.adoptedStyleSheets.length, "the input's sheet and the stepper's").to.equal(2);
  expect(all() === want, 'every computed property of the host and its input, before and after').to.equal(true);
  expect(text.querySelector('[data-vera-part="stepper"]'), 'no stepper was added').to.equal(null);
});

const RED = 'rgb(255, 0, 0)';
const color = (host) => getComputedStyle(host.querySelector('b')).color;
const red = css`b { color: rgb(255, 0, 0); }`;

it('@verajs/styles in light DOM: the hoisted block follows a one-step move, and nothing is set up or run again', async () => {
  for (const [direction, from, to] of DIRECTIONS) {
    const tag = `x-moved-${direction.replaceAll(' ', '-')}`;
    const counts = { setups: 0, effects: 0, cleanups: 0 };
    define({ tag, styles: red }, () => {
      counts.setups++;
      /** A computed made in setup is an owner kept on the element: the move must not trip over that list. */
      const n = signal(1);
      const twice = computed(() => n.value * 2);
      effect(() => { counts.effects++; return () => counts.cleanups++; });
      return () => html`<b>${twice.value}</b>`;
    });
    const host = await mounted(from(), `<${tag}></${tag}>`);
    expect(color(host), `CONTROL: ${direction}, before the move`).to.equal(RED);
    to().append(host);
    expect(color(host), direction).to.equal(RED);
    flush();
    await frames(2);
    expect(counts, direction).to.deep.equal({ setups: 1, effects: 1, cleanups: 0 });
  }
});

it('two sheets of its own and the hoisted block on one class: all three follow, there and back, past a list the page replaced', async () => {
  define({ tag: 'x-three-sheets', styles: red }, (host) => {
    effect(() => {
      adoptOwnSheet(host, '_$testOne$', 'x-three-sheets b { padding-top: 11px; }');
      adoptOwnSheet(host, '_$testTwo$', 'x-three-sheets b { padding-left: 12px; }');
    }, { timing: 'layout' });
    return () => html`<b>1</b>`;
  });
  const all = (host) => { const s = getComputedStyle(host.querySelector('b')); return [s.color, s.paddingTop, s.paddingLeft]; };
  const want = [RED, '11px', '12px'];
  const first = shadow();
  const second = shadow();
  const host = await mounted(first, '<x-three-sheets></x-three-sheets>');
  expect(all(host), 'CONTROL: before the move').to.deep.equal(want);
  second.append(host);
  expect(all(host), 'there').to.deep.equal(want);
  first.append(host);
  expect(all(host), 'and back').to.deep.equal(want);
  expect(first.adoptedStyleSheets.length, 'nothing adopted twice').to.equal(3);
  first.adoptedStyleSheets = [];
  shadow().append(host);
  expect(all(host), 'from a root whose list the page replaced').to.deep.equal(want);
});

it('moveBefore() into another root', async function () {
  if (typeof Element.prototype.moveBefore !== 'function') return this.skip();
  define({ tag: 'x-move-before', styles: red }, () => () => html`<b>1</b>`);
  const host = await mounted(shadow(), '<x-move-before></x-move-before>');
  expect(color(host), 'CONTROL: before the move').to.equal(RED);
  shadow().moveBefore(host, null);
  expect(color(host)).to.equal(RED);
});

it('a component paused by `persist` and put back in another root is styled there', async () => {
  define({ tag: 'x-paused-move', persist: 30, styles: red }, () => () => html`<b>1</b>`);
  const host = await mounted(page(), '<x-paused-move></x-paused-move>');
  host.remove();
  await frames(2);
  shadow().append(host);
  expect(color(host)).to.equal(RED);
});

it("a subclass with no styles of its own does not take its base's on a move", async () => {
  class Base extends HTMLElement {
    static styles = red;
    connectedCallback() { init(this, () => () => html`<b>1</b>`); }
  }
  class Child extends Base { static styles = null; }
  /** Adds nothing: core's wrapper gives it a connectedCallback of its own, and it takes its base's styles as its own. */
  class Same extends Base {}
  customElements.define('x-move-base', Base);
  customElements.define('x-move-child', Child);
  customElements.define('x-move-same', Same);
  const base = await mounted(page(), '<x-move-base></x-move-base>');
  const child = await mounted(page(), '<x-move-child></x-move-child>');
  const same = await mounted(page(), '<x-move-same></x-move-same>');
  expect([color(base), color(same), color(child) === RED], 'CONTROL: before the move').to.deep.equal([RED, RED, false]);
  const root = shadow();
  root.append(child);
  expect(root.adoptedStyleSheets.length, 'the child brings nothing').to.equal(0);
  root.append(same);
  expect([color(same), color(child) === RED], 'a subclass that adds nothing').to.deep.equal([RED, false]);
  root.append(base);
  expect([color(base), color(child) === RED]).to.deep.equal([RED, false]);
});

/** Last: hmr's own `customElements.define` stays in place once wired. */
it('a hmr redefine keeps the call: the component still carries its block to another root', async () => {
  wire([hmr]);
  define({ tag: 'x-hmr-move', styles: red }, () => () => html`<b>1</b>`);
  const host = await mounted(page(), '<x-hmr-move></x-hmr-move>');
  define({ tag: 'x-hmr-move', styles: red }, () => () => html`<b>2</b>`);
  flush();
  await frames(2);
  expect([host.textContent, color(host)], 'CONTROL: swapped, before the move').to.deep.equal(['2', RED]);
  shadow().append(host);
  expect(color(host)).to.equal(RED);
});
