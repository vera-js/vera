/**
 * **Lite refuses, in development, the foreign raw-text shapes core's renderer refuses** (2026-12-05): a binding inside an
 * SVG/MathML `<title>` or `<style>` beside an element there. Core's renderer refuses it in development
 * (`foreign-raw-text`, tests/raw-text-binding-refusals.test.mjs) and production renders it; lite rendered it in both, so
 * lite did what core refuses — the tier rule broken, found by the lite-parity fuzz on a rotated seed (its template is the
 * last row of REFUSED). Lite now runs the same development scan (shared-utils' `tagShape`), and production pays nothing:
 * its bundle is byte-identical, and each shape does there what it did before. The legitimate neighbors render in both
 * builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>');
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet'])
  globalThis[key] = dom.window[key];
const lite = await load('lite');

let tags = 0;
/** One template rendered by a lite component: its markup, or `THREW <message>` (a connect error reaches the window). */
const render = (make) => {
  const tag = `zz-frt-${tags++}`;
  let error;
  const listener = (event) => {
    error = event.error;
    event.preventDefault();
  };
  dom.window.addEventListener('error', listener);
  try {
    lite.define(tag, () => () => make(lite));
    const host = document.body.appendChild(document.createElement(tag));
    const out = host.innerHTML.replace(/<!---->/g, '');
    host.remove();
    return error === undefined ? out : `THREW ${error.message}`;
  } catch (e) {
    return `THREW ${e.message}`;
  } finally {
    dom.window.removeEventListener('error', listener);
  }
};

const fuzzStrings = Object.freeze(Object.assign(['<svg> href="<textarea><p onclick=', '<!--<title></textarea></svg>'], { raw: ['<svg> href="<textarea><p onclick=', '<!--<title></textarea></svg>'] }));
const REFUSED = {
  'svg title: text binding beside an element': ({ html }) => html`<svg><title>${'x'}<tspan>y</tspan></title></svg>`,
  'svg title: binding inside an element': ({ html }) => html`<svg><title><tspan>${'x'}</tspan></title></svg>`,
  'svg style: binding inside an element': ({ html }) => html`<svg><style><a href=${'x'}></a></style></svg>`,
  'an svg template': ({ svg }) => svg`<title><tspan>${'x'}</tspan></title>`,
  'the fuzz find (seed 709858458 #85): an svg textarea holding a bound element': ({ html }) => html(fuzzStrings, null),
};
const ALLOWED = {
  'svg title: text only': [({ html }) => html`<svg><title>${'Revenue'}</title></svg>`, '<svg><title>Revenue</title></svg>'],
  'svg title: an element, no binding': [({ html }) => html`<svg><title>a <tspan>y</tspan></title></svg>`, '<svg><title>a <tspan>y</tspan></title></svg>'],
  'svg title: an attribute on the title itself': [({ html }) => html`<svg><title class=${'c'}>t</title></svg>`, '<svg><title class="c">t</title></svg>'],
  'html title': [({ html }) => html`<title>${'x'}</title>`, '<title>x</title>'],
  /** A self-closed style in SVG is empty: the binding after it renders (the shared scan once read it as the style's). */
  'svg style: self-closed, a bound element after it': [({ html }) => html`<svg><style/><text>${'v'}</text></svg>`, '<svg><style></style><text>v</text></svg>'],
};

/**
 * Production runs no scan, as before: lite's parse loses the hole in four of these shapes and refuses them as it always
 * did (`tier-hole-position`); the fuzz's shape keeps its hole and renders what the parser made.
 */
const PRODUCTION = {
  'svg title: text binding beside an element': 'THREW html: https://verajs.dev/e/tier-hole-position',
  'svg title: binding inside an element': 'THREW html: https://verajs.dev/e/tier-hole-position',
  'svg style: binding inside an element': 'THREW html: https://verajs.dev/e/tier-hole-position',
  'an svg template': 'THREW html: https://verajs.dev/e/tier-hole-position',
  'the fuzz find (seed 709858458 #85): an svg textarea holding a bound element': '<svg> href="<textarea></textarea></svg><p></p>',
};

test('the foreign raw-text shapes: refused in development with core\'s code and advice; production as before', () => {
  for (const [label, make] of Object.entries(REFUSED)) {
    const out = render(make);
    if (isProduction) assert.equal(out, PRODUCTION[label], label);
    else {
      assert.match(out, /^THREW html: a binding inside <(title|style|textarea)> in SVG or MathML/, `${label}: ${out}`);
      assert.match(out, /\(foreign-raw-text\)$/, `${label}: core's code`);
    }
  }
});

test('the legitimate neighbors render, in both builds', () => {
  for (const [label, [make, expected]] of Object.entries(ALLOWED)) assert.equal(render(make), expected, label);
});

test('CONTROL: a refusal reaches the helper (an unfinished tag, refused in every build)', () => {
  assert.match(render(({ html }) => html`<div ${'x'}`), /^THREW /);
});
