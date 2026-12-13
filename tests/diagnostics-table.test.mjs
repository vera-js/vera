/**
 * **The diagnostics table is a MANIFEST, and this is what makes it one.**
 *
 * Prose used to live as string literals at 47 call sites, where nothing could read it: a code
 * raised with no words, a table entry nobody raises, a code spelled two ways — all invisible, all
 * things a person notices only by accident. As one table keyed by code, both directions become
 * checkable, and that is most of why the table is worth its indirection.
 *
 * It paid immediately. `every-not-object` and `swipe-not-object` were each doing two different
 * jobs — *the attribute is not an object* and *one ENTRY's value is not an object* — which no
 * reader of either call site would have questioned, and which would have made one docs page and
 * one Studio inspector row wrong for both refusals at once. Splitting them was a consequence of
 * writing this file, not of reading the code.
 *
 * **No pack is exempt.** `motion/*` was, briefly and deliberately: it arrived from the retired
 * `@verajs/motion` funneling every refusal through one `motion-refused` code carrying a composed
 * sentence, which is why its prose shipped to production when no other pack's did and why not one
 * of its refusals could be addressed by a docs page or an inspector row. It now names 73 of its
 * own, and the test that pinned the exemption has been replaced by one asserting there is none —
 * on the instruction its own control carried, which was to delete it the day motion joined.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { closingParen, topLevelArgs } from './source-calls.mjs';
import { fsPath, posix } from '../scripts/fs-path.mjs';


/** The engine's table and each pack's own (one per pack entry, so a pack's development bundle carries only its prose),
 *  listed once in scripts/diagnostic-tables.mjs. */
const { DIRECTIVES: LISTED } = await import('../scripts/diagnostic-tables.mjs');
const DIRECTIVES = {};
for (const table of LISTED.tables)
  for (const [code, prose] of Object.entries((await import(`../packages/directives/${table}`)).PROSE)) {
    assert.ok(!(code in DIRECTIVES), `"${code}" is in two of directives' tables`);
    DIRECTIVES[code] = prose;
  }
/** `@verajs/motion`'s own table (2026-10-09) — its codes reach the engine through the pack, so ONE manifest
 *  holds both tables: a raise is covered by either, and the ownership test below says which. */
const { PROSE: MOTION } = await import('../packages/motion/src/diagnostics.ts');
const PROSE = { ...DIRECTIVES, ...MOTION };

/** Every `.ts` under the package, so a new pack cannot quietly sit outside the check. */
const files = (dir, into = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    /** With `/` on every platform: the owner checks below match `/`-written package paths. */
    const path = posix(join(dir, entry.name));
    if (entry.isDirectory()) files(path, into);
    else if (path.endsWith('.ts')) into.push(path);
  }
  return into;
};

/**
 * Codes as RAISED. Reads the third argument of the five-argument form and the first of the
 * three-argument one — a code built at runtime (`ve.code ?? 'value-bad'`) contributes its literal
 * fallback, which is the one this table has to cover.
 */


/**
 * `[callee, index of the code argument]` — the engine's own form puts it third, `Ctx`'s first. And the shared API every
 * migrated package raises through: `diagnostic(area, subject, 'code', …)` and `misuse(name, 'code', …)` — without
 * them the first directives message on that API (`core-protocol`, 2026-10-09) read as orphaned prose. And `warnOnce` /
 * `errorOnce` (D29, 2026-11-12), `diagnostic()`'s arguments with the code third. And the kernel's reporter,
 * `sink(element, 'code', args)` (2026-11-29), the code second: the floor its contributed reporter replaces.
 */
const FORMS = [['sink(', 1], ['ctx.reject(', 0], ['context.reject(', 0], ['seams.reject(', 2], ['reject(', 2], ['diagnostic(', 2], ['misuse(', 1], ['warnOnce(', 2], ['errorOnce(', 2]];

const raised = new Map();
/**
 * **Kernel seam names look exactly like codes** (`seams.contribute('motion-driver', …)`, read as `seam('motion-driver')`)
 * and a doc comment names them where neither call is, so they are collected across motion's sources first and
 * subtracted from the broad scan below, as directive names are. A seam name that is ALSO a code would hide that code,
 * so that overlap is asserted empty. The host reads its driver's seam through a kind-keyed table
 * (`const SEAM = { play: 'motion-driver', scroll: 'motion-driver-scroll' }`, then `seam(SEAM[kind])`), so a name
 * that table holds is a seam name too, even before any module contributes it.
 */
const SEAMS = new Set(files(fsPath(new URL('../packages/motion/src', import.meta.url))).flatMap((path) => {
  const text = readFileSync(path, 'utf8');
  const called = [...text.matchAll(/\b(?:contribute|seam)\(\s*'([a-z][a-z0-9-]*)'/g)].map((m) => m[1]);
  const tabled = [...text.matchAll(/\bconst SEAM = \{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/'([a-z][a-z0-9-]*)'/g)].map((v) => v[1]));
  return [...called, ...tabled];
}));
assert.ok(SEAMS.has('motion-driver'), `CONTROL: the seam names were read (${[...SEAMS].join(', ') || 'none'})`);
assert.ok(SEAMS.has('motion-driver-scroll'), `CONTROL: the host's seam table was read (${[...SEAMS].join(', ')})`);
/** Three roots since the package cut: the engine, the motion engine (@verajs/motion — its codes
 *  flow through the same reject/PROSE table), and the shared value grammar. */
const ROOTS = ['../packages/directives/src', '../packages/motion/src', '../packages/shared-utils/src'];
for (const path of ROOTS.flatMap((root) => files(fsPath(new URL(root, import.meta.url))))) {
  const text = readFileSync(path, 'utf8');
  const rel = path.slice(path.indexOf('packages/') + 'packages/'.length);
  const seen = new Set();
  for (const [callee, index] of FORMS) {
    let at = 0;
    while ((at = text.indexOf(callee, at)) !== -1) {
      /** `ctx.reject(` also contains `reject(`; only the bare form needs the boundary check. */
      if ((callee === 'reject(' || callee === 'diagnostic(' || callee === 'misuse(' || callee === 'warnOnce(' || callee === 'errorOnce(') && /[a-zA-Z.]/.test(text[at - 1] ?? ' ')) { at += callee.length; continue; }
      const end = closingParen(text, at + callee.length);
      const args = topLevelArgs(text.slice(at + callee.length, end));
      const key = `${at}`;
      at = end;
      if (seen.has(key)) continue;
      seen.add(key);
      /** A raise explained by `SHARED.` is the shared table's (diagnostics-tables holds it), not directives'. */
      if (args.some((arg) => arg.includes('SHARED.'))) continue;
      /** A runtime code (`ve.code ?? 'value-bad'`) contributes its literal fallback — the one the
       *  table has to cover, since the other branch is the parser's own vocabulary. */
      const literal = (args[index] ?? '').match(/'([a-z][a-z0-9-]*)'/);
      if (!literal) continue;
      if (!raised.has(literal[1])) raised.set(literal[1], new Set());
      raised.get(literal[1]).add(rel);
    }
  }

  /**
   * Motion raises through routes of its own — `pageProblem('code')`, a `{ code }` object pushed
   * onto the refusal pipeline, a lookup in its settings-type map. Rather than teach the scanner
   * three more shapes, every `motion-*`/`split-*` literal in that directory counts as a raise:
   * those strings are only ever codes there, and the alternative is a scanner that silently misses
   * a route and reports live prose as orphaned.
   */
  if (rel.startsWith('motion/') || rel.includes('/motion/')) {
    /** A directive's own NAME looks exactly like a code — `data-vd-motion-group` declares
     *  `name: 'motion-group'` — so the names are subtracted rather than reported as codes with
     *  no prose, which is what the broad scan first did. */
    const names = new Set([...text.matchAll(/name:\s*'([a-z][a-z0-9-]*)'/g)].map((m) => m[1]));
    for (const match of text.matchAll(/'((?:motion|split)-[a-z0-9-]+)'/g)) {
      if (names.has(match[1]) || SEAMS.has(match[1])) continue;
      if (!raised.has(match[1])) raised.set(match[1], new Set());
      raised.get(match[1]).add(rel);
    }
  }

  /**
   * The parser reaches the registry by a SECOND route, and missing it made twelve live codes look
   * like orphaned prose. `parse.ts` throws a `ValueError` carrying its own code, and the engine
   * rejects under that code rather than a literal of its own — so `fail('object-missing-colon', …)`
   * is a raise, even though no `reject(` call names it anywhere.
   */
  /** A THIRD route: a refusal that travels as a throw names its code at the throw site, not in a
   *  `reject(` call — `refusal('payload-not-walkable', …)` and `error.code = '…'` both count. */
  for (const match of text.matchAll(/(?:refusal\(|\.code = )'([a-z][a-z0-9-]*)'/g)) {
    if (!raised.has(match[1])) raised.set(match[1], new Set());
    raised.get(match[1]).add(rel);
  }

  /** A FOURTH route: a refusal chosen before the call, `const refusal = own ? null : 'stream-foreign-markup'`, then
   *  handed to `reject(refusal)` by the deliverer (remote's stream and socket paths, 2026-12-13). Every literal in the
   *  choice counts; the call names only the variable, so without this both stream codes read as orphaned prose. Only in
   *  a file that hands the variable on: a leftover `const refusal = 'code'` nothing passes to reject() raises nothing. */
  if (/\breject\(\s*refusal\b/.test(text)) for (const choice of text.matchAll(/\bconst refusal = ([^;]*);/g)) {
    for (const match of choice[1].matchAll(/'([a-z][a-z0-9-]*)'/g)) {
      if (!raised.has(match[1])) raised.set(match[1], new Set());
      raised.get(match[1]).add(rel);
    }
  }

  for (const match of text.matchAll(/\bfail\('([a-z][a-z0-9-]*)'/g)) {
    if (!raised.has(match[1])) raised.set(match[1], new Set());
    raised.get(match[1]).add(rel);
  }
}

/**
 * **A code in the SHARED table is the shared table's, whatever route raises it** — not only when the call names
 * `SHARED.` in its arguments (the check above): motion()'s option check hands reject() the shared text through a
 * variable, as reject's caller-text path takes it (2026-10-09). tests/diagnostics-tables holds the shared table.
 */
const { proseOf } = await import('../scripts/diagnostic-tables.mjs');
const SHARED_CODES = Object.keys(proseOf(await import('../packages/shared-utils/src/diagnostics.ts')));
assert.ok(SHARED_CODES.includes('unknown-option'), 'CONTROL: the shared table was read');
for (const code of SHARED_CODES) raised.delete(code);

test('every code raised has an entry — no refusal without words', () => {
  /**
   * **The floor.** `raised` comes from a walk of the sources, and an empty walk leaves `missing`
   * empty too. The orphan test below has been carrying this implicitly — with nothing raised,
   * every entry in the table would be an orphan — but an implicit floor is one refactor away from
   * being no floor, and a check that reads as coverage while scanning nothing is the failure this
   * suite exists to prevent one level down.
   */
  assert.ok(raised.size >= 20, `the source walk found only ${raised.size} raised code(s) — it scanned nothing`);
  const missing = [...raised.keys()]
    .filter((code) => !(code in PROSE))
    .map((code) => `${code} (raised in ${[...raised.get(code)].join(', ')})`);
  assert.deepEqual(missing, [],
    'a code with no table entry records a refusal that cannot explain itself, in dev or in the docs');
});

test('each code lives in its owner\'s table: what @verajs/motion raises is motion\'s, and no code is in both', () => {
  assert.ok(Object.keys(MOTION).length >= 50, `CONTROL: motion's table has ${Object.keys(MOTION).length} entries`);
  const both = Object.keys(MOTION).filter((code) => code in DIRECTIVES);
  assert.deepEqual(both, [], 'a code in both tables is two texts for one page');
  const fromMotion = (code) => [...(raised.get(code) ?? [])].some((file) => file.startsWith('motion/src/'));
  assert.deepEqual(Object.keys(DIRECTIVES).filter(fromMotion), [], '@verajs/motion raises these, so their prose belongs in its table — a standalone embedder reads them there');
  assert.deepEqual(Object.keys(MOTION).filter((code) => !fromMotion(code)), [], 'motion\'s table holds a code @verajs/motion never raises — it belongs to the pack, in directives\' table');
});

test('every entry is actually raised — no orphan prose', () => {
  const orphans = Object.keys(PROSE).filter((code) => !raised.has(code));
  assert.deepEqual(orphans, [],
    'an entry nothing raises is prose that ships to the docs describing a refusal that cannot happen');
});

/**
 * **The motion exemption is GONE, and this is what replaced it.**
 *
 * That test asserted motion was the only pack raising codes with no table entry, and its control
 * said in as many words: *if motion ever joins the table this is measuring nothing — delete it
 * then*. It joined. So the claim inverts — no pack is exempt now — and the two tests above already
 * enforce it in both directions for every file, motion included.
 */
test('no kernel seam name is also a diagnostic code, so subtracting the seam names hides no code', () => {
  const both = [...SEAMS].filter((name) => name in PROSE);
  assert.deepEqual(both, [], 'a seam and a code share a name');
});

test('no pack is exempt: every code raised anywhere has an entry', () => {
  const exempt = [...raised.keys()].filter((code) => !(code in PROSE));
  assert.deepEqual(exempt, [],
    'the last exemption was motion, folded in deliberately — a new one is a regression, not a choice');
});

test('no entry is empty, and a fix never repeats its message', () => {
  for (const [code, prose] of Object.entries(PROSE)) {
    const [message, fix] = prose(...Array.from({ length: 4 }, (_, i) => `{a${i}}`));
    assert.ok(typeof message === 'string' && message.length > 0, `${code} has no message`);
    assert.notEqual(fix, message, `${code}'s fix restates its message instead of saying what to do`);
  }
});

test('production carries none of it', () => {
  const bundle = readFileSync(
    new URL('../packages/directives/dist/vera-directives.min.js', import.meta.url), 'utf8');
  const sample = ['was not declared by the state', 'nothing wired provides', 'is not a direction'];
  for (const text of sample) {
    assert.doesNotMatch(bundle, new RegExp(text),
      'the table is referenced only inside __DEV__, so rollup drops the module entirely');
  }
});
