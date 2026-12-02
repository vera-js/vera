/**
 * **The two JSX spellings the `srcdoc-attribute` warning names set the property, and the attribute is refused**
 * (2026-12-02). A bound `srcdoc` ATTRIBUTE renders its value as an HTML document, so it is refused and the warning says
 * how to bind the PROPERTY for trusted markup: `.srcdoc={…}` in `.jsx`, and the spread `{...{ '.srcdoc': … }}` in `.tsx`,
 * whose parser cannot read the dot. A named spelling that did not work would send a reader to a dead end, so each is
 * compiled and rendered here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { transformJsx } = await load('jsx');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'Comment', 'Text', 'DocumentFragment', 'MutationObserver', 'customElements', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame'])
  globalThis[key] = dom.window[key];
const core = await load('core');
const { renderer, renderInto } = await load('renderer');
const { spread } = await load('renderer/spread');
core.wire([renderer]);

/** A JSX module, compiled as `file`, run with core's `html` and the renderer's `spread`. */
const compiled = (source, file) => {
  const code = transformJsx(source, file, { namespaces: false }).replace(/^import .*\n/gm, '').replace(/export const (\w+)/, 'const $1');
  return new Function('html', 'spread', `${code}\nreturn view;`)(core.html, spread);
};

const DOC = '<p>trusted</p>';
const shown = (view) => {
  const root = dom.window.document.createElement('div');
  const warned = [];
  const warn = console.warn;
  console.warn = (...args) => warned.push(args.join(' '));
  try {
    renderInto(view(DOC), root);
  } finally {
    console.warn = warn;
  }
  const iframe = root.querySelector('iframe');
  assert.ok(iframe, 'CONTROL: the iframe rendered');
  return { srcdoc: iframe.srcdoc, attribute: iframe.getAttribute('srcdoc'), warned };
};

test('.srcdoc={…} in .jsx sets the property and warns nothing', () => {
  const got = shown(compiled('export const view = (doc) => <iframe .srcdoc={doc} />;', 'view.jsx'));
  assert.equal(got.srcdoc, DOC);
  assert.deepEqual(got.warned, []);
});

test("{...{ '.srcdoc': … }} in .tsx sets the property and warns nothing", () => {
  const got = shown(compiled("export const view = (doc) => <iframe {...{ '.srcdoc': doc }} />;", 'view.tsx'));
  assert.equal(got.srcdoc, DOC);
  assert.deepEqual(got.warned, []);
});

test('a bound srcdoc ATTRIBUTE is refused, and the warning names both JSX spellings', { skip: isProduction && 'development only' }, () => {
  const got = shown(compiled('export const view = (doc) => <iframe srcdoc={doc} />;', 'view.jsx'));
  assert.equal(got.attribute, null, 'never written');
  assert.equal(got.srcdoc, '');
  assert.equal(got.warned.length, 1);
  assert.match(got.warned[0], /srcdoc-attribute/);
  assert.ok(got.warned[0].includes('.srcdoc={…}') && got.warned[0].includes("{...{ '.srcdoc': … }}"), got.warned[0]);
});
