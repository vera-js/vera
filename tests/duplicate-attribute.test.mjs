/**
 * **The first attribute of a name wins over a static** (Brian, 2026-12-10): core's renderer and lite render each row
 * of `duplicate-attribute-rows.mjs` as the HTML parser keeps the template as written; two bindings of one name both
 * write, so the last wins (lite refuses). Development names every repeat (`duplicate-attribute`; two bindings, `duplicate-binding`); production says nothing. The rows were found by the lite parity
 * fuzz: core's scan renames a bound attribute before the parse, so the parser saw no repeat and core kept a later
 * static that lite (and the browser, for the template as written) drop. Core's renderer is rendered with `renderInto`,
 * lite through a defined element (its refusal reaches the window's error event). The server's rows are
 * `ssr-duplicate-attributes.test.mjs`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { ROWS, attributesOf, drawn, valuesOf } from './duplicate-attribute-rows.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];
const core = await load('core');
const { renderer, renderInto } = await load('renderer');
core.wire([renderer]);
const lite = await load('lite');

/** Runs `fn` with `console.warn` captured; returns what it printed. */
const warnings = (fn) => {
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    fn();
  } finally {
    console.warn = warn;
  }
  return said;
};
/** The names a `duplicate-attribute` or `duplicate-binding` warning names, in order. */
const dropped = (said) => said.filter((s) => /duplicate-(attribute|binding)/.test(s)).map((s) => /writes `([^`]+)`/.exec(s)?.[1].replace(/[A-Z]/g, (c) => c.toLowerCase()));
const folded = (names) => names.map((n) => n.replace(/[A-Z]/g, (c) => c.toLowerCase()));

let seq = 0;

test('CONTROL: the rows hold every order the rule decides', () => {
  assert.ok(ROWS.length >= 20, `${ROWS.length} rows`);
  assert.ok(ROWS.some((r) => r[4] === 'refused') && ROWS.some((r) => r[4] === 'same'));
  assert.ok(ROWS.some((r) => r[5].length > 0) && ROWS.some((r) => r[5].length === 0));
});

for (const [name, source, values, renders, liteDoes, names, extra = {}] of ROWS) {
  test(`core: ${name}`, () => {
    const counter = { calls: 0 };
    const host = document.createElement('div');
    const said = warnings(() => renderInto(drawn(source)(core.html, valuesOf(values, counter)), host));
    const element = host.firstElementChild;
    assert.ok(element, 'CONTROL: it rendered');
    assert.equal(attributesOf(element), renders);
    if (extra.text !== undefined) assert.equal(element.textContent, extra.text);
    if (extra.clicks !== undefined) {
      element.click();
      assert.equal(counter.calls, extra.clicks, 'listeners that ran');
    }
    assert.deepEqual(dropped(said), isProduction ? [] : folded(names), 'what development named as dropped');
    if (extra.refusal && !isProduction) assert.ok(said.some((s) => s.includes(extra.refusal)), `the ${extra.refusal} refusal is named too`);
    if (extra.words && !isProduction) assert.ok(said.some((s) => s.includes(extra.words)), `the warning says "${extra.words}": ${said}`);
  });

  test(`lite: ${name}`, () => {
    const counter = { calls: 0 };
    const tag = `dup-lite-${seq++}`;
    let error;
    const listener = (event) => {
      error = event.error;
      event.preventDefault();
    };
    dom.window.addEventListener('error', listener);
    let host;
    const said = warnings(() => {
      lite.define({ tag }, () => () => drawn(source)(lite.html, valuesOf(values, counter)));
      host = document.body.appendChild(document.createElement(tag));
    });
    dom.window.removeEventListener('error', listener);
    try {
      if (liteDoes === 'refused') {
        assert.match(String(error?.message), /tier-hole-position/, 'lite refuses: the parser dropped the hole');
      } else {
        assert.equal(error, undefined, String(error?.message));
        const element = host.querySelector('p, input');
        assert.ok(element, 'CONTROL: it rendered');
        assert.equal(attributesOf(element), renders);
        if (extra.clicks !== undefined) {
          element.click();
          assert.equal(counter.calls, extra.clicks, 'listeners that ran');
        }
      }
      /** Lite's names come from its source scan, before the parse: the same names, whatever the parser then does. */
      assert.deepEqual(dropped(said), isProduction ? [] : folded(extra.liteNames ?? names), 'what development named as dropped');
    } finally {
      host?.remove();
    }
  });
}

/**
 * **A foreign element's statics keep the parser's case** (`viewBox` on SVG), so core folds them before it compares: a
 * binding `viewbox` after a static `viewBox` is the static's repeat and refused, and a binding `viewBox` before a static
 * `viewBox` removes the static. Without the fold the first keeps both attributes.
 */
test('core: on SVG, a binding and a static of one name compare by ASCII case', () => {
  const host = document.createElement('div');
  const said = warnings(() => renderInto(core.html`<svg viewBox="0 0 2 2" viewbox=${'x'}></svg>`, host));
  assert.equal(host.firstElementChild?.localName, 'svg', 'CONTROL: it rendered an svg');
  assert.equal(attributesOf(host.firstElementChild), 'viewBox=0 0 2 2');
  assert.deepEqual(dropped(said), isProduction ? [] : ['viewbox']);
  const later = document.createElement('div');
  const named = warnings(() => renderInto(core.html`<svg viewBox=${'0 0 1 1'} viewBox="0 0 2 2"></svg>`, later));
  assert.equal(attributesOf(later.firstElementChild), 'viewBox=0 0 1 1');
  assert.deepEqual(dropped(named), isProduction ? [] : ['viewbox']);
});
