/**
 * **A DANGEROUS KEY IS REFUSED BY NAME, AND THE CARRIER NO LONGER DEPENDS ON THAT.**
 *
 * `data-vd-state="{ __proto__: { hacked: 1 }, safe: 2 }"` used to parse, and the nested object
 * became READABLE THROUGH THAT REGION'S STATE while `Object.keys` showed nothing. Traced:
 * `engine.ts` built its carrier as `const initial = {}` — a plain object, so it carried
 * `Object.prototype` — and the parsed object is null-prototype, so `Object.keys(parsed)` returned
 * `__proto__` as an ordinary key. Assigning it hit `Object.prototype`'s `__proto__` ACCESSOR and
 * replaced the carrier's prototype with the authored value; `createStore` wrapped that, and reads of
 * undeclared names resolved through the injection.
 *
 * **It was concealment rather than privilege escalation** — anyone able to write the attribute could
 * already write `{ hacked: 1 }` outright — but this framework advertises that markup from a fetch, a
 * server render or a CMS is live on arrival, so attribute text is untrusted input by design, and a
 * state key that survives enumeration is a real hiding place. Scoped to one region; `Object.prototype`
 * was never touched.
 *
 * **Two fixes, and this pins both**, because either alone would leave the other's job undone:
 *   the GRAMMAR refuses `__proto__`/`constructor`/`prototype` at key parse, in one shared
 *     `FORBIDDEN_KEYS` every reader uses — a property of the INPUT, so it survives any handoff
 *   the CARRIER is `Object.create(null)` — so a future producer that is not the shared grammar
 *     cannot re-open the same hole
 *
 * The part that did not exist before at all: the injection is now REFUSED WITH A DIAGNOSTIC. Reading
 * `__proto__` always warned; writing it never did.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver',
  'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const directives = await load('directives');
directives.wireDirectives([directives.expressions, ...directives.interactions]);
const doc = dom.window.document;

/** Mount a region and hand back its state plus anything the engine said while doing it. */
const region = async (value) => {
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  const el = doc.createElement('div');
  el.setAttribute('data-vd-state', value);
  doc.body.appendChild(el);
  await directives.settled();
  console.warn = warn;
  const state = directives.stateOf(el);
  /** Snapshot before removing: `stateOf` returns a live proxy bound to the element. */
  const snapshot = state === null ? null : { ...state };
  return { el, state, snapshot, said: said.join(' | ') };
};

test('THE REPRODUCTION: the injected key is refused, by name, with a diagnostic', async () => {
  const { state, said } = await region("{ __proto__: { hacked: 1 }, safe: 2 }");
  assert.equal(state, null, 'the whole region is refused — a poisoned seed is not partially applied');
  if (!isProduction) {
    assert.match(said, /__proto__/, 'the refusal NAMES the key');
    assert.match(said, /not a legal key|name-forbidden/, 'and says why');
  }
  assert.ok(said.length > 0, 'the INJECTION is reported — before this fix only the READ ever warned');
});

test('…and the injected member is not reachable through the state', async () => {
  const { state } = await region("{ __proto__: { hacked: 1 }, safe: 2 }");
  assert.equal(state, null, 'nothing to read from');
  /** The CONTROL: a clean region works, so "refused" above is about the key and not about the
   *  directive being broken for everything. */
  const clean = await region('{ safe: 2 }');
  assert.deepEqual(clean.snapshot, { safe: 2 }, 'a clean region still seeds normally');
  assert.equal(clean.state.hacked, undefined, 'and carries nothing it was not given');
});

test('no Object.prototype pollution, and no cross-region leak', async () => {
  await region("{ __proto__: { hacked: 1 } }");
  await region("{ '__proto__': { hacked: 1 } }");
  assert.equal({}.hacked, undefined, 'Object.prototype is untouched');
  const other = await region('{ safe: 2 }');
  assert.equal(other.state.hacked, undefined, 'a different region sees nothing');
});

test('QUOTING IS NOT A WAY PAST IT — both spellings refuse identically', async () => {
  /** The requirement that made one shared `FORBIDDEN_KEYS` checked on BOTH spellings the right
   *  shape: a guard that only looked at bare identifiers would be bypassed by a quoted key, which
   *  is exactly how the quoted-key fix could have introduced a hole. */
  const bare = await region('{ __proto__: 1 }');
  const quoted = await region("{ '__proto__': 1 }");
  assert.equal(bare.state, null);
  assert.equal(quoted.state, null);
});

test('the other two dangerous names are refused too', async () => {
  for (const name of ['constructor', 'prototype']) {
    const { state } = await region(`{ ${name}: 1 }`);
    assert.equal(state, null, `${name} is refused`);
  }
  /** The CONTROL that keeps the denylist honest: a name merely CONTAINING one of them is fine. */
  const ok = await region('{ constructorName: 1, myPrototype: 2 }');
  assert.deepEqual(ok.snapshot, { constructorName: 1, myPrototype: 2 },
    'the rule matches whole names, not substrings');
});

test('the carrier is null-prototype, so it does not depend on the grammar refusing anything', async () => {
  /**
   * Belt and braces, asserted separately: even for an ORDINARY seed the carrier must not inherit
   * from `Object.prototype`, because that is what made the injection possible. If someone ever
   * routes a parsed object here from a producer other than the shared grammar, the seam holds.
   */
  const { state } = await region('{ safe: 2 }');
  assert.equal(state.toString, undefined, 'no inherited Object.prototype members are visible');
  assert.equal(state.hasOwnProperty, undefined, 'including the ones a plain object would carry');
});
