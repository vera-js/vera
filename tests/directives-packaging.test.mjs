/**
 * The §16b packaging claims, asserted rather than trusted.
 *
 * **Substrate adoption** is the page-B scenario promoted to a feature: `vera.min.js` and
 * `vera-directives.min.js` (which bakes its own copy of core's store machinery) loaded together
 * used to mean two store registries — a component and a directive writing the "same" key and
 * never notifying each other. `wire([directives])` now hands the engine the page's core through `connect` (a page-global
 * `Symbol.for('vera.core')` stamp did this until 2026-10-09 — the side channel 0.2.0 removed by construction). The
 * production run of
 * this file is the real test — that is the only build where two copies exist to reconcile; the
 * development run holds one shared core and passes structurally.
 *
 * **The shaking test** is the tree-shakeability claim measured: the root entry re-exports
 * everything, and naming only what you use must be what you pay for. Verified under Rollup —
 * which is the claim the docs are allowed to make, no wider. Both directions are asserted,
 * because a probe that measures nothing reports perfect behavior: the marker must be ABSENT
 * from the lean bundle and PRESENT in the full one, or the marker itself has drifted.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { fsPath } from '../scripts/fs-path.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

/** ORDER IS THE POINT: `wire([directives])` hands the engine the page's core BEFORE its first activation. */
const { wire } = await load('core');
/** The raw hook primitive is core-internal since `effect` (2026-10-22): reached through core's own hand-off, `$s[2]`. */
const createHook = (await load('core')).inserts.$s[2];
const { directives, wireDirectives, interactions, expressions, settled, stateOf } = await load('directives');
wire([directives]);
wireDirectives([expressions, interactions]);

const doc = dom.window.document;

test('adoption: wire([directives]) hands the engine the PAGE core — a directive write notifies a page-core hook (one registry)', async () => {
  assert.equal(globalThis[Symbol.for('vera.core')], undefined, 'no page-global stamp — the hand-off is wire\'s connect');

  const host = doc.createElement('div');
  host.innerHTML = `
    <div data-vd-state="{ n: 1 }">
      <button data-vd-on-click="{ n: n + 1 }">+</button>
      <output data-vd-text="n"></output>
    </div>`;
  doc.body.appendChild(host);
  await settled();

  const carrier = host.querySelector('[data-vd-state]');
  const store = stateOf(carrier);
  assert.equal(store.n, 1, 'the carrier activated');

  /** Subscribe through the OUTER core — the component side of page B. If the engine had used its
   *  baked copy, this hook would subscribe into a registry the directive never writes to. */
  const seen = [];
  const run = createHook({
    element: /** @type {HTMLElement} */ ({}),
    priority: 30,
    callback: () => {
      seen.push(store.n);
    },
  });
  run?.(undefined, true);
  await settled();
  assert.deepEqual(seen, [1], 'the control: the hook ran and read the store at all');

  host.querySelector('button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, composed: true }));
  await settled();
  assert.equal(host.querySelector('output').textContent, '2', 'the directive side updated');
  assert.equal(seen.at(-1), 2, 'and the page-core hook was notified — ONE registry, page B is fixed');
});

test('shaking: naming only the engine and interaction drops the expression tier (Rollup)', async () => {
  const { rollup } = await import('rollup');
  const dev = fsPath(new URL('../packages/directives/dist/development/vera-directives.js', import.meta.url));
  const bundleOf = async (source) => {
    const build = await rollup({
      input: 'probe',
      external: ['@verajs/core'],
      onwarn: () => {},
      plugins: [{
        name: 'virtual-probe',
        resolveId: (id) => (id === 'probe' ? id : id === '@verajs/directives' ? dev : null),
        load: (id) => (id === 'probe' ? source : null),
      }],
    });
    const { output } = await build.generate({ format: 'esm' });
    return output[0].code;
  };

  /**
   * `parseTier` is a FUNCTION NAME declared only in `expressions.ts`, and the marker is an
   * identifier rather than a string for a reason worth keeping: this test used to look for
   * `'strict-spelling'`, that tier's `===` teaching refusal, until the diagnostics table moved
   * every code into one module the ENGINE imports — so the string appeared in a bundle that
   * contains none of the tier's code, and the proxy failed while the claim it stands for was still
   * true. A code is now shared vocabulary; only the implementation is exclusive.
   */
  const lean = await bundleOf(`import { wireDirectives, interactions } from '@verajs/directives'; wireDirectives(interaction);`);
  const full = await bundleOf(`import { wireDirectives, interactions, expressions } from '@verajs/directives'; wireDirectives([expressions, interactions]);`);
  assert.ok(full.includes('parseTier'), 'the control: the marker exists when expressions IS imported');
  assert.ok(!lean.includes('parseTier'), 'the claim: unimported packs cost nothing under Rollup');
  assert.ok(lean.includes('data-vd-'), 'and the engine itself was retained');
});

/**
 * **Directives carries no motion** (2026-12-05): motion is built on directives and wires into its kernel, never the
 * reverse, so no directives bundle, in either build, holds motion's code or imports its package. `vd:motion` is a
 * marker only motion's engine writes. CONTROL: motion's kinetics bundle (the engine behind the lean host) holds it, so the
 * scan can see it.
 */
test('no directives bundle carries motion or imports it, in either build', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.ok(read('packages/motion/dist/vera-motion-kinetics.min.js').includes('vd:motion'), 'CONTROL: the marker is in motion itself');
  const dir = new URL('../packages/directives/dist/', import.meta.url);
  const files = [
    ...readdirSync(dir).filter((f) => f.endsWith('.min.js')),
    ...readdirSync(new URL('development/', dir)).filter((f) => f.endsWith('.js') || f.endsWith('.d.ts')).map((f) => `development/${f}`),
  ];
  assert.ok(files.length >= 20, `CONTROL: only ${files.length} directives files read`);
  const carrying = files.filter((f) => { const text = readFileSync(new URL(f, dir), 'utf8'); return text.includes('vd:motion') || /from\s*["']@verajs\/motion/.test(text); });
  assert.deepEqual(carrying, [], 'these directives files carry motion');
});

test('a core of ANOTHER protocol is declined, with one warning, and the engine keeps its own copy', async () => {
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    /** A registry as a different release's core would hand it: `$s` with another protocol number. */
    const foreign = new Map();
    foreign.$s = [999, () => { throw new Error('a foreign createStore must never be called'); }, () => {}, (fn) => fn()];
    directives.connect(foreign);
  } finally {
    console.warn = warn;
  }
  const ours = said.filter((line) => line.includes('core-protocol'));
  assert.equal(ours.length, 1, `one warning, by code, in every build: ${said.join(' | ')}`);
  if (!isProduction) assert.match(ours[0], /different releases[\s\S]*Update both together\.[\s\S]*\(core-protocol\)$/, 'development says why');
  /** The one code-only shape every production diagnostic has (shared-utils `diagnostic`) — not a second format. */
  else assert.equal(ours[0], '[vera] directives: wire — https://verajs.dev/e/core-protocol', 'production: the code and its docs entry');
});
