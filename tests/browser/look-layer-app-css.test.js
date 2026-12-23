/**
 * **An app's own CSS on our components, with no `!important`**: Tailwind 4's, and below it four rules that apps had to force.
 *
 * **Tailwind 4**: a utility changes a dialog, a menu, a tooltip, a toast and a listbox, what they look like and
 * what they work by, and Tailwind's own reset leaves a dialog in the middle. `fixtures/tailwind-4.css` is what tailwindcss 4.3.3
 * itself wrote for these classes (its `compile`, over `@import "tailwindcss"`), with its reset in `base` and the classes in
 * `utilities`; the package is no dependency here. The pages: as Tailwind writes it, with the order of the layers stated and not, and
 * with the utilities in no layer (`@import "tailwindcss/utilities.css"`, whose rules are the same ones), which is also what a class
 * of the page's own is.
 *
 * Each page is an iframe with the components loaded in it. A closed popup has no box, so what is read of it is the value the cascade
 * gave: `auto` stays `auto`.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { until } from './until.js';

const TAILWIND = await (await fetch('/tests/browser/fixtures/tailwind-4.css')).text();
const [, BEFORE, UTILITIES] = /^([\s\S]*)@layer utilities \{([\s\S]*)\}\s*$/.exec(TAILWIND);
const ORDER = '@layer theme, base, vera, components, utilities;';

const BODY = `
  <vera-dialog id="bare"><dialog aria-label="Bare"><p>Text</p></dialog></vera-dialog>
  <vera-dialog id="centered"><dialog aria-label="Centered"><p>Text</p></dialog></vera-dialog>
  <vera-dialog id="drawer" placement="end"><dialog aria-label="Drawer"><p>Text</p></dialog></vera-dialog>
  <vera-dialog id="sheet" placement="bottom"><dialog aria-label="Sheet"><p>Text</p></dialog></vera-dialog>
  <vera-dialog id="beside" nonmodal><dialog aria-label="Beside"><p>Text</p></dialog></vera-dialog>
  <vera-menu><button slot="trigger" popovertarget="menu">Actions</button><div slot="menu" id="menu" popover="auto"><button value="a">A</button></div></vera-menu>
  <button popovertarget="tip" aria-describedby="tip">Save</button><span id="tip" data-vera-tooltip popover="manual">Saves a draft</span>
  <vera-listbox aria-label="Send to"><ul id="list"><li><label><input type="checkbox" name="to" value="a"> Ann</label></li></ul></vera-listbox>
  <vera-toast duration="none"><div id="toast">Saved</div></vera-toast>
  <dialog id="engine" aria-label="Engine"><p>Text</p></dialog>
  <div id="plain" hidden></div>`;

const SERVED = ['#beside > dialog[data-vera-part="dialog"]', '#menu[data-vera-menu]', '[data-vera-listbox] #list[role="listbox"]', ':popover-open > #toast[data-vera-toast-state]'];

/** The node, a class, the property read, what the class makes of it, and whether a rule of ours writes that property too: of the look, or one the component works by. */
const CASES = [
  ['#drawer > dialog', 'm-auto', 'margin-top', 'auto', 'works'],
  ['#centered > dialog', 'mt-20', 'margin-top', '80px', 'works'],
  ['#centered > dialog', 'p-12', 'padding-top', '48px', 'look'],
  ['#centered > dialog', 'w-96', 'width', '384px', null],
  ['#sheet > dialog', 'w-40', 'width', '160px', 'works'],
  ['#beside > dialog', 'z-10', 'z-index', '10', 'works'],
  ['#menu', 'mt-20', 'margin-top', '80px', 'works'],
  ['#menu', 'inset-4', 'top', '16px', 'works'],
  ['#menu', 'p-12', 'padding-top', '48px', 'look'],
  ['#menu', 'w-96', 'width', '384px', null],
  ['#tip', 'mt-20', 'margin-top', '80px', 'works'],
  ['#tip', 'p-12', 'padding-top', '48px', 'look'],
  ['#tip', 'w-40', 'width', '160px', null],
  ['#toast', 'p-12', 'padding-top', '48px', 'look'],
  ['#toast', 'w-40', 'width', '160px', null],
  ['#list', 'max-h-24', 'max-height', '96px', 'look'],
];

let frame;
afterEach(() => frame?.remove());
const page = async (css, body, served) => {
  frame = document.createElement('iframe');
  frame.style.cssText = 'width:900px;height:700px';
  frame.srcdoc = `<!doctype html><html><head><style>${css}</style></head><body>${body}<script type="module" src="/tests/browser/fixtures/look-layer-in-frame.js"></script></body></html>`;
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const doc = frame.contentDocument;
  /** The last line of the frame's script: every sheet is adopted by then, also one whose component marks nothing (the tooltip's). */
  await until(() => doc.documentElement.hasAttribute('data-loaded'), `${ON}: the frame's components are loaded`, 15000);
  const missing = () => served.filter((selector) => doc.querySelector(selector) === null);
  await until(() => missing().length === 0, () => `${ON}: served, but ${missing()}`, 15000);
  return doc;
};

for (const [name, css, wins] of [
  ['in its layer, the order stated', ORDER + TAILWIND, true],
  ['in its layer, no order stated', TAILWIND, false],
  ['in no layer, the order stated', ORDER + BEFORE + UTILITIES, true],
  ['in no layer, no order stated', BEFORE + UTILITIES, true],
])
  it(`a utility ${name}: ${wins ? 'wins over a rule of ours' : 'loses to a rule of ours, and sets what we do not (CONTROL)'}; a dialog with no class is in the middle`, async function () {
    this.timeout(30000);
    const doc = await page(css, BODY, SERVED);
    const { getComputedStyle } = doc.defaultView;
    const plain = doc.getElementById('plain');
    const wrong = [];
    for (const [selector, utility, property, value, ours] of CASES) {
      const node = doc.querySelector(selector);
      const read = (el) => getComputedStyle(el).getPropertyValue(property);
      plain.className = utility;
      expect(read(plain), `${ON}: CONTROL, .${utility} is on the page`).to.equal(value);
      const without = read(node);
      expect(without, `${ON}: CONTROL, ${selector} has another ${property}`).to.not.equal(value);
      node.classList.add(utility);
      const now = read(node);
      node.classList.remove(utility);
      if (now !== (wins || ours === null ? value : without)) wrong.push(`${selector} .${utility}: ${property} ${without} -> ${now}`);
    }
    expect(wrong, ON).to.deep.equal([]);

    const { innerHeight } = doc.defaultView;
    const middle = (dialog) => {
      dialog.showModal();
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      dialog.close();
      return [Math.abs(left + right - doc.documentElement.clientWidth) < 24, Math.abs(top + bottom - innerHeight) < 4];
    };
    expect(middle(doc.querySelector('#bare > dialog')), `${ON}: ours`).to.deep.equal([true, true]);
    expect(middle(doc.getElementById('engine')), `${ON}: CONTROL, the reset is on the page: the engine's own is in the corner`).to.deep.equal([false, false]);
  });

/**
 * What apps forced with an `!important` before: the app's rule, the node read (and its pseudo-element), and of each property what
 * the rule makes of it and whether ours sets it. The button's rule stands under `@media (pointer: coarse)` in an app; the runner
 * emulates no coarse pointer (`emulateMedia` has no such feature), so the rule is read with no media query, which weighs nothing.
 */
const FORCED = [
  [
    "vera-tabs: [slot='tabs'] with display:none hides the tabs",
    '<vera-tabs value="a"><div slot="tabs"><button type="button" value="a">A</button><button type="button" value="b">B</button></div><section data-value="a">1</section><section data-value="b">2</section></vera-tabs>',
    '[data-vera-tabs] > [data-vera-part="tablist"] > [role="tab"]',
    "[slot='tabs'] { display: none }",
    ["[slot='tabs']", null],
    { display: ['none', true] },
  ],
  [
    'vera-command-palette: a disabled command is not struck through',
    /** Open: a palette marks its commands at the first opening. */
    '<vera-command-palette><dialog open aria-label="Commands"><input type="search" placeholder="Type a command"><ul><li><button type="button" value="a">A</button></li><li><button type="button" id="off" aria-disabled="true">B</button></li></ul></dialog></vera-command-palette>',
    '#off[data-vera-command-palette="option"]',
    "vera-command-palette [aria-disabled='true'] { text-decoration: none }",
    ['#off', null],
    { 'text-decoration-line': ['none', true] },
  ],
  [
    "vera-tree: a branch's chevron takes another shape and scale",
    '<vera-tree aria-label="Files"><ul><li aria-expanded="false"><span>A</span><ul><li><span>B</span></li></ul></li></ul></vera-tree>',
    '[data-vera-tree] [role="treeitem"][aria-expanded] > [data-vera-part="label"]',
    "[aria-expanded] > [data-vera-part='label']::before { clip-path: inset(25%); scale: 0.8 }",
    ["[aria-expanded] > [data-vera-part='label']", '::before'],
    { 'clip-path': ['inset(25%)', true], scale: ['0.8', false] },
  ],
  [
    'vera-button: a larger target (with no @media (pointer: coarse), which the runner cannot emulate)',
    '<vera-button><button type="button">Save</button></vera-button>',
    'button[data-vera-button]',
    '[data-vera-button] { min-block-size: 2.75rem }',
    ['button', null],
    { 'min-height': ['44px', true] },
  ],
];

for (const [name, body, served, rule, [selector, pseudo], expected] of FORCED)
  it(`${name}: in no layer, and in one after vera (CONTROL: in one that no order names, ours stays)`, async function () {
    this.timeout(30000);
    const doc = await page('', body, [served]);
    const read = () => {
      const style = doc.defaultView.getComputedStyle(doc.querySelector(selector), pseudo);
      return Object.fromEntries(Object.keys(expected).map((property) => [property, style.getPropertyValue(property)]));
    };
    const ours = read();
    const theirs = Object.fromEntries(Object.entries(expected).map(([property, [value]]) => [property, value]));
    for (const property of Object.keys(expected)) expect(ours[property], `${ON}: CONTROL, ours has another ${property}`).to.not.equal(theirs[property]);
    const sheet = doc.head.appendChild(doc.createElement('style'));
    const under = (css) => {
      sheet.textContent = css;
      return read();
    };
    expect(under(rule), `${ON}: in no layer`).to.deep.equal(theirs);
    expect(under(`@layer vera, app; @layer app { ${rule} }`), `${ON}: in a layer after vera`).to.deep.equal(theirs);
    const stays = Object.fromEntries(Object.entries(expected).map(([property, [value, set]]) => [property, set ? ours[property] : value]));
    expect(under(`@layer app { ${rule} }`), `${ON}: CONTROL, no order stated`).to.deep.equal(stays);
  });
