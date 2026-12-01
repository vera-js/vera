/**
 * **`:disabled` / `:enabled`: the cases, and the engines' answers to them.** The engines are the oracle (jsdom answers
 * a fieldset-inherited control both `:disabled` and `:enabled`). One module feeds three readers with the same code:
 * `tests/browser/ssr-disabled-engines.test.js` asks each engine and fails when one changes its answer (the table is
 * then updated, with `docs/BROWSER-LEDGER.md`); `tests/ssr-disabled.test.mjs` asks the server DOM and holds it to the
 * table, and holds jsdom, the regression net, to the rows it answers otherwise (`JSDOM_DIFFERS`).
 *
 * An answer is two characters: `D` or `-` for `:disabled`, then `E` or `-` for `:enabled`.
 *
 * `root`: `body` (connected), `template` (inside a `template`'s content: never upgraded), `detached` (parsed into an
 * element never connected: the engines upgrade it all the same, row 37), `template-clone` (the content's clone, still
 * inert) and `template-clone-connected` (that clone appended to the body). `define`: a custom element defined BEFORE
 * the markup is parsed, or `after` it is parsed (connected, an engine upgrades it then; detached, not until `connect`
 * appends it). Cases run in order in one document, so each tag is defined once, by the first case that names it.
 */

/** Form-associated through its own class, and through a superclass (an engine reads the property at `define()`). */
const DEFINE = {
  'x-fa': (w) => class extends w.HTMLElement { static formAssociated = true; },
  'x-late': (w) => class extends w.HTMLElement { static formAssociated = true; },
  'x-inh': (w) => { class Base extends w.HTMLElement { static formAssociated = true; } return class extends Base {}; },
  'x-plain': (w) => class extends w.HTMLElement {},
  'x-det': (w) => class extends w.HTMLElement { static formAssociated = true; },
  'x-det2': (w) => class extends w.HTMLElement { static formAssociated = true; },
};

/** [markup, selector, options]. The engines' answers, case by case, are `ANSWERS` below. */
export const CASES = [
  // own attribute, each element the spec names
  ['<button disabled>b</button>', 'button'],
  ['<button>b</button>', 'button'],
  ['<input disabled>', 'input'],
  ['<input type="hidden" disabled>', 'input'],
  ['<input type="hidden">', 'input'],
  ['<select disabled></select>', 'select'],
  ['<textarea disabled></textarea>', 'textarea'],
  ['<optgroup disabled label="g"></optgroup>', 'optgroup'],
  ['<select><option disabled>o</option></select>', 'option'],
  ['<fieldset disabled></fieldset>', 'fieldset'],
  // elements the spec does NOT name: never :disabled, never :enabled
  ['<li disabled>x</li>', 'li'],
  ['<div disabled>x</div>', 'div'],
  ['<a href="#" disabled>x</a>', 'a'],
  ['<x-item disabled>x</x-item>', 'x-item'],
  // inheritance from a disabled fieldset, and the first-legend exemption
  ['<fieldset disabled><button>b</button></fieldset>', 'button'],
  ['<fieldset disabled><div><input></div></fieldset>', 'input'],
  ['<fieldset disabled><legend><button>b</button></legend></fieldset>', 'legend button'],
  ['<fieldset disabled><legend>a</legend><legend><button id="second">b</button></legend></fieldset>', '#second'],
  ['<fieldset disabled><div><legend><button>b</button></legend></div></fieldset>', 'legend button'],
  ['<fieldset disabled><fieldset><button>b</button></fieldset></fieldset>', 'fieldset fieldset button'],
  ['<fieldset><fieldset disabled><button>b</button></fieldset></fieldset>', 'button'],
  ['<fieldset disabled><legend><fieldset><button>b</button></fieldset></legend></fieldset>', 'legend button'],
  ['<fieldset disabled><legend><fieldset><button>b</button></fieldset></legend></fieldset>', 'legend fieldset'],
  ['<fieldset disabled><fieldset><legend><button>b</button></legend></fieldset></fieldset>', 'button'],
  // option and optgroup
  ['<select><optgroup disabled label="g"><option>o</option></optgroup></select>', 'option'],
  ['<optgroup disabled label="g"><div><option>o</option></div></optgroup>', 'option'],
  ['<fieldset disabled><select><option>o</option></select></fieldset>', 'option'],
  ['<fieldset disabled><select><optgroup label="g"></optgroup></select></fieldset>', 'optgroup'],
  // the attribute's value does not matter; absence does
  ['<button disabled="false">b</button>', 'button'],
  ['<button disabled="">b</button>', 'button'],
  // form-associated custom elements: upgraded ones only
  ['<x-fa disabled></x-fa>', 'x-fa', { define: 'before' }],
  ['<fieldset disabled><x-fa></x-fa></fieldset>', 'x-fa'],
  ['<x-fa></x-fa>', 'x-fa'],
  ['<x-inh disabled></x-inh>', 'x-inh', { define: 'before' }],
  ['<x-plain disabled></x-plain>', 'x-plain', { define: 'before' }],
  ['<x-late disabled></x-late>', 'x-late', { define: 'after' }],
  ['<template><x-fa disabled></x-fa></template>', 'x-fa', { root: 'template' }],
  ['<x-fa disabled></x-fa>', 'x-fa', { root: 'detached' }],
  // which optgroup disables an option: the nearest, any, and across a select
  ['<optgroup disabled label="a"><optgroup label="b"><option>o</option></optgroup></optgroup>', 'option'],
  ['<optgroup label="a"><optgroup disabled label="b"><option>o</option></optgroup></optgroup>', 'option'],
  ['<optgroup disabled label="a"><div><div><option>o</option></div></div></optgroup>', 'option'],
  ['<optgroup disabled label="a"><select><option>o</option></select></optgroup>', 'option'],
  // a template's content cloned (still inert), then the clone connected (upgraded)
  ['<template><x-fa disabled></x-fa></template>', 'x-fa', { root: 'template-clone' }],
  ['<template><x-fa disabled></x-fa></template>', 'x-fa', { root: 'template-clone-connected' }],
  // parsed detached while the tag is UNDEFINED, then defined: not upgraded until connected
  ['<x-det disabled></x-det>', 'x-det', { root: 'detached', define: 'after' }],
  ['<x-det2 disabled></x-det2>', 'x-det2', { root: 'detached', define: 'after', connect: true }],
  // an option outside any select
  ['<option>o</option>', 'option'],
];

/**
 * One case's answer in a window `w` (a browser's, or the server DOM's globals), with the same code everywhere.
 * Returns `D-`, `-E`, `--` or `DE`, or `MISSING` when the selector finds nothing (a broken case, never an answer).
 */
export const answer = (w, [html, selector, options = {}]) => {
  const tag = selector.split(' ').pop().split(':')[0];
  if (options.define === 'before' && !w.customElements.get(tag)) w.customElements.define(tag, DEFINE[tag](w));
  let el;
  if (options.root === 'detached') {
    const holder = w.document.createElement('div');
    holder.innerHTML = html;
    if (options.define === 'after' && !w.customElements.get(tag)) w.customElements.define(tag, DEFINE[tag](w));
    if (options.connect) w.document.body.replaceChildren(holder);
    el = holder.querySelector(selector);
  } else {
    w.document.body.innerHTML = html;
    const content = options.root?.startsWith('template') ? w.document.body.querySelector('template').content : null;
    if (options.root === 'template') el = content.querySelector(selector);
    else if (options.root === 'template-clone') el = content.cloneNode(true).querySelector(selector);
    else if (options.root === 'template-clone-connected') {
      w.document.body.append(content.cloneNode(true));
      el = w.document.body.querySelector(`:scope > ${selector}`);
    }
    else el = w.document.body.querySelector(selector);
    if (options.define === 'after' && !w.customElements.get(tag)) w.customElements.define(tag, DEFINE[tag](w));
  }
  if (!el) return 'MISSING';
  return `${el.matches(':disabled') ? 'D' : '-'}${el.matches(':enabled') ? 'E' : '-'}`;
};

/**
 * Each engine's answer to each case: [Chromium, Firefox, WebKit], measured 2026-12-01 on Playwright 1.65.1
 * (Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2), headless, through `answer()` above.
 */
export const ANSWERS = [
  ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['-E', '-E', '-E'],
  ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'],
  ['--', '--', '--'], ['--', '--', '--'], ['--', '--', '--'], ['--', '--', '--'], ['D-', 'D-', 'D-'],
  ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'],
  ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['-E', '-E', '-E'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'],
  ['D-', 'D-', 'D-'], ['D-', '-E', 'D-'], ['D-', '-E', 'D-'], ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'],
  ['D-', 'D-', 'D-'], ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['D-', 'D-', 'D-'], ['--', '--', '--'],
  ['D-', 'D-', 'D-'], ['--', '--', '--'], ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['D-', 'D-', 'D-'],
  ['D-', 'D-', 'D-'], ['-E', '-E', '-E'], ['--', '--', '--'], ['D-', 'D-', 'D-'], ['--', '--', '--'],
  ['D-', 'D-', 'D-'], ['-E', '-E', '-E'],
];

/**
 * **Where the engines split, the server's answer, and why.** An `option` or `optgroup` in a `select` under
 * `fieldset[disabled]`: Chromium and WebKit answer `:disabled`; Firefox does not, and neither does the spec, whose
 * fieldset rule names only `button`, `input`, `select`, `textarea`, `fieldset` and form-associated custom elements
 * (the `select` itself is disabled; its options are not). The server follows the spec (docs/BROWSER-LEDGER.md).
 */
export const SPEC = { 26: '-E', 27: '-E' };

/**
 * **Rows the server cannot parse**, answered `MISSING` there: this DOM declines an `optgroup` inside a `select` or
 * inside another `optgroup` (`ssr-markup-declined`: it parses only markup it can reproduce exactly). A parser limit,
 * not a `:disabled` answer: `tests/ssr-disabled.test.mjs` builds these trees with `createElement` instead and holds
 * the server to the same rows.
 */
export const SERVER_DECLINES = {
  24: '<select><optgroup><option>',
  38: '<optgroup><optgroup><option>',
  39: '<optgroup><optgroup><option>',
};

/** The server's expected answer for row `i`: the engines' when they agree, else the spec's (`SPEC`). */
export const expected = (i) => {
  const [cr, fx, wk] = ANSWERS[i];
  if (cr === fx && fx === wk) return cr;
  if (!(i in SPEC)) throw new Error(`row ${i}: the engines split (${cr} ${fx} ${wk}) and SPEC names no answer`);
  return SPEC[i];
};

/**
 * **Rows where the server knowingly answers otherwise**, with the answer it gives and why. Row 44: an element parsed,
 * detached, while its tag was undefined, then defined, is not upgraded in any engine until it is connected (`define`
 * upgrades only elements in the document). This DOM parses markup lazily, when it is first queried, so whether a tag
 * was defined when the markup was written is not known here, and the server takes the element as upgraded. Modeling
 * custom-element upgrade on the server is its own decision, not this batch's.
 */
export const SERVER_DIVERGES = { 44: 'D-' };

/**
 * **Where jsdom answers otherwise than the engines**, by class: the reason it is the regression net and never the
 * oracle here. Pinned exactly, so a jsdom that changes is noticed (`tests/ssr-disabled.test.mjs`).
 */
export const JSDOM_DIFFERS = {
  'a fieldset-inherited control answers both :disabled and :enabled': [14, 15, 17, 19, 20],
  'a legend not the fieldset\'s first child exempts, or a nested fieldset\'s legend shields from the outer': [18, 23],
  'an option is disabled only by a parent optgroup outside a select': [24, 25, 39, 40],
  'form-associated custom elements are no form controls': [30, 31, 32, 33, 35, 37, 43, 45],
};
