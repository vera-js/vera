/**
 * **THREE OBJECT READERS, ONE GRAMMAR — do they agree?**
 *
 * The same braced object literal is read by three separate hand-written parsers:
 *
 *   1. `parseValue`            `@verajs/shared-utils/value-grammar.ts` — the shared reader, inlined
 *                              into motion and the directives engine
 *   2. the expression tier      `expressions.ts`, inside `compile` — `{…}` appearing INSIDE an
 *                              expression, values compiled to thunks
 *   3. `parseTier`/`parseObject` `expressions.ts` — a value that STARTS with `{`, which is what a
 *                              `data-vd-state` attribute is
 *
 * `expressions.ts`'s own header calls (1) this file's "LITTLE TWIN" and says *"change one grammar's
 * surface and visit the other"*, and a comment inside (3) admits the key rule "was written out three
 * times". Nothing enforced it. Quoted keys were accepted by (2) and refused by (1) and (3) for as
 * long as (2) has existed, so `data-vd-state="{ 'open': false }"` died while the identical literal
 * parsed one tier up.
 *
 * **This suite is written BEFORE the readers are collapsed onto one core, deliberately.** Its job at
 * that moment is to record what today's three copies actually do — including every place they
 * legitimately differ — so the collapse is measured against a baseline rather than against memory.
 * Afterwards it stays as the guard that keeps them identical.
 *
 * **It compares ACCEPT/REFUSE and the KEY SET, never the diagnostic.** The readers legitimately
 * word their refusals differently today (an unterminated quoted key is `string-unterminated` in the
 * shared reader and `object-missing-colon` in the directives one), and pinning that here would
 * freeze the worse message in place rather than let the collapse fix it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver',
  'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { parseValue } = await import('../packages/shared-utils/src/value-grammar.ts');
const directives = await load('directives');
directives.wireDirectives([directives.expressions, ...directives.interactions]);
const doc = dom.window.document;

/**
 * **ZERO, and it got here from three.** The baseline this suite was written to record was:
 *   duplicate key        the expression tier ACCEPTED `{ a: 1, a: 2 }`, last-wins; the others refused
 *   `__proto__` bare     shared kept it as a key, the expression tier refused it, the state tier
 *                        let it reach a carrier that had `Object.prototype` and lost its prototype
 *   `__proto__` quoted   the same three-way split
 * All three are closed: duplicates refused everywhere, and `__proto__`/`constructor`/`prototype`
 * refused at KEY PARSE by one shared `FORBIDDEN_KEYS`, in all three readers.
 *
 * Any future number here is a regression, not a measurement — the readers are supposed to be
 * indistinguishable, and this is the only thing that checks it.
 */
const EXPECTED_DISAGREEMENTS = 0;

/**
 * One corpus, covering every key SHAPE the grammar admits or refuses. Values are kept trivial on
 * purpose — this asks what counts as a key, not what counts as a value.
 */
const CORPUS = [
  ['bare key', '{ a: 1 }'],
  ['single-quoted key', "{ 'a': 1 }"],
  ['double-quoted key', '{ "a": 1 }'],
  ['hyphenated bare key', '{ a-b: 1 }'],
  ['custom property key', '{ --x: 1 }'],
  ['at-scoped key', '{ "@a": 1 }'],
  ['numeric key', '{ 1: 2 }'],
  ['dotted key', '{ a.b: 1 }'],
  ['empty quoted key', "{ '': 1 }"],
  ['missing key', '{ : 1 }'],
  ['unterminated quoted key', "{ 'a: 1 }"],
  ['missing colon', '{ a 1 }'],
  ['missing comma', '{ a: 1 b: 2 }'],
  ['trailing comma', '{ a: 1, }'],
  ['duplicate key', '{ a: 1, a: 2 }'],
  ['empty object', '{}'],
  ['nested object', '{ a: { b: 1 } }'],
  ['quoted and bare mixed', "{ 'a-b': 1, c: 2 }"],
  ['dangerous name, bare', '{ __proto__: 1 }'],
  ['dangerous name, quoted', "{ '__proto__': 1 }"],
];

/** `{ ok, keys }` — accepted or not, and the key set it produced, sorted. Never the diagnostic. */
const shape = (value) => (value && typeof value === 'object' && !Array.isArray(value)
  ? { ok: true, keys: Object.keys(value).sort() }
  : { ok: true, keys: [] });
const refused = { ok: false, keys: [] };

/** READER 1 — the shared grammar, read directly from its canonical source. */
const readShared = (source) => {
  try {
    return shape(parseValue(source));
  } catch {
    return refused;
  }
};

/** READER 2 — `{…}` inside an EXPRESSION, values compiled to thunks. */
const readExpressionTier = (source) => {
  try {
    const thunk = directives.compileExpression(source);
    const out = thunk(() => undefined);
    return shape(out);
  } catch {
    return refused;
  }
};

/**
 * READER 3 — a value that STARTS with `{`, which is the `data-vd-state` path. Driven through a real
 * region rather than an exported function, because that is the only way in: `parseTier` is private
 * and reached through the engine's wiring.
 */
let region = 0;
const readStateTier = async (source) => {
  const el = doc.createElement('div');
  el.setAttribute('data-vd-state', source);
  el.setAttribute('data-region', String(region++));
  doc.body.appendChild(el);
  await directives.settled();
  const state = directives.stateOf(el);
  /** Snapshot BEFORE removing: `stateOf` returns a live proxy bound to the element. */
  const out = state === null ? refused : shape({ ...state });
  el.remove();
  return out;
};

const readers = [
  ['shared', readShared],
  ['expression-tier', readExpressionTier],
  ['state-tier', readStateTier],
];

test('THE CONTROL: all three readers actually read, and actually refuse', async () => {
  /**
   * Without this, a reader that threw on everything would report perfect "agreement" with another
   * that also threw, and the whole suite would be vacuous in the one direction that matters.
   */
  for (const [name, read] of readers) {
    assert.deepEqual(await read('{ a: 1 }'), { ok: true, keys: ['a'] }, `${name}: reads a plain object`);
    assert.equal((await read('{ : 1 }')).ok, false, `${name}: refuses a missing key`);
  }
});

test('BASELINE: what the three readers do with every key shape', async (t) => {
  /**
   * Printed rather than only asserted, because this suite's first job is to RECORD the starting
   * point before the collapse. The assertion below is what makes it a guard; the table is what makes
   * it a baseline.
   */
  const rows = [];
  const disagreements = [];
  for (const [label, source] of CORPUS) {
    const results = [];
    for (const [, read] of readers) results.push(await read(source));
    const shown = results.map((r) => (r.ok ? `[${r.keys.join(',')}]` : 'REFUSED'));
    const agree = shown.every((s) => s === shown[0]);
    rows.push(`  ${agree ? ' ' : '✗'} ${label.padEnd(24)} ${shown[0].padEnd(12)} ${shown[1].padEnd(12)} ${shown[2]}`);
    if (!agree) disagreements.push({ label, source, shown });
  }
  t.diagnostic(`\n    ${'case'.padEnd(26)} ${'shared'.padEnd(12)} ${'expr-tier'.padEnd(12)} state-tier\n${rows.join('\n')}`);
  t.diagnostic(`\n  ${disagreements.length} disagreement(s) of ${CORPUS.length} cases`);
  for (const d of disagreements) t.diagnostic(`    ${d.label}: ${d.source}  ->  ${d.shown.join(' | ')}`);

  /**
   * **The number is pinned, not the absence.** Before the collapse this records how far apart the
   * copies are; after it, the expected value is 0 and any regression fails here. Changing it is a
   * deliberate edit that has to say which direction the grammar moved.
   */
  assert.equal(disagreements.length, EXPECTED_DISAGREEMENTS,
    `the readers disagree on ${disagreements.length} cases, pinned at ${EXPECTED_DISAGREEMENTS}`);
});
