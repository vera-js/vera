/**
 * **A code whose words depend on a parameter publishes every wording** (`scripts/diagnostic-entries.mjs`). An entry
 * once held only the sentence with every parameter given, so `unknown-directive`'s ordinary advice ("Wire its pack…")
 * reached neither `diagnostics.json` nor its page. Read from source, so nothing need be built.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { entriesOf } from '../scripts/diagnostic-entries.mjs';
import { DIRECTIVES, TABLES, proseOf } from '../scripts/diagnostic-tables.mjs';
import { errorPage, pagesOf } from '../scripts/error-pages.mjs';

/** Source imports `./x.js` for what the build emits, and jsx's table imports shared-utils by its package name. */
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    const source = context.parentURL?.includes('/packages/') && /^\.{1,2}\/.*\.js$/.test(specifier);
    return next(source ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});

const real = [];
for (const { name, tables } of [DIRECTIVES, ...TABLES])
  for (const table of tables) real.push({ name, entries: entriesOf(proseOf(await import(new URL(`../packages/${name}/${table}`, import.meta.url).href))) });
const entries = real.flatMap((table) => table.entries);

const entryOf = (prose) => entriesOf({ probe: prose })[0];

test('a code with one wording is the entry it always was, and codes are sorted', () => {
  assert.equal(
    JSON.stringify(entriesOf({ b: (key) => [`"${key}" is wrong.`, 'Fix it.'], a: () => ['no parameters.'] })),
    '[{"code":"a","params":[],"message":"no parameters."},{"code":"b","params":["key"],"message":"\\"{key}\\" is wrong.","fix":"Fix it."}]',
  );
});

test('another wording is published with the parameters it does without', () => {
  assert.deepEqual(entryOf((name, near) => [`no ${name}.`, near ? `Did you mean ${near}?` : 'Check the spelling.']), {
    code: 'probe',
    params: ['name', 'near'],
    message: 'no {name}.',
    fix: 'Did you mean {near}?',
    others: [{ without: ['near'], message: 'no {name}.', fix: 'Check the spelling.' }],
  });
  assert.deepEqual(entryOf((kept) => [kept ? 'it was kept.' : 'it was dropped.']).others, [{ without: ['kept'], message: 'it was dropped.' }], 'one with no fix has none');
  assert.deepEqual(entryOf((a, b) => [a || b ? 'one is given.' : 'neither is given.']).others, [{ without: ['a', 'b'], message: 'neither is given.' }], 'one that takes two parameters to bring about');
});

test('a wording that says nothing of its own is not published', () => {
  const none = (prose, why) => assert.equal('others' in entryOf(prose), false, why);
  none((key) => [`"${key}" is wrong.`], 'the sentence with undefined in it');
  none((key) => [key ? `"${key}" is known.` : `${key} is not.`], 'another sentence with undefined in it');
  none((key) => [`"${key.slice(1)}" is wrong.`.replace('key}', '{key}')], 'one that throws');
  none((key) => [key ? 'the same.' : 'the same.'], 'a repeat');
  none((raw, detail) => [`could not parse "${raw}"${detail ? `: ${detail}` : ''}.`], 'the sentence less its detail');
  none((where, segment) => [`${where ? `${where}: ` : ''}${segment} is wrong.`], 'the sentence less its first words');
  none((tag, advice) => [`<${tag}> is misplaced.`, advice], 'the fix left out, where the fix is the parameter');
  assert.throws(() => entryOf(() => { throw new Error('broken entry'); }), /broken entry/, 'an entry that cannot be said at all is an error');
});

test('a sentence that says "undefined" itself keeps its other wording', () => {
  const { others } = entryOf((key, near) => [`${key} reads undefined.`, near ? `Try ${near}.` : 'Declare it.']);
  assert.deepEqual(others, [{ without: ['near'], message: '{key} reads undefined.', fix: 'Declare it.' }]);
});

test('the codes with another wording, and the parameter each turns on', () => {
  assert.ok(entries.length >= 400, `CONTROL: ${entries.length} entries were read from source`);
  const found = entries.filter(({ others }) => others).map(({ code, others }) => `${code} without ${others.map(({ without }) => without.join('+')).join(', ')}`);
  assert.deepEqual(
    found.sort(),
    [
      'fetch-not-html without type',
      'motion-bad-unit without takes',
      'motion-no-such-key without meant',
      'motion-option-unusable without fallback',
      'router-init-option without known',
      'router-no-outlet without view',
      'shadow-option without platform',
      'ssr-timeout without waitingOn',
      'unknown-action without known',
      'unknown-directive without declined',
      'wire-directive-value without kernel',
    ],
    'a new one needs its two headings in scripts/error-pages.mjs (WHEN), and its line here',
  );
});

test('each of their pages heads every wording with when it is said', () => {
  const pages = pagesOf(real).filter(({ texts }) => texts.some(({ others }) => others.length));
  assert.ok(pages.length > 0, 'CONTROL: some pages have another wording');
  for (const page of pages) {
    const html = errorPage(page);
    const wordings = 1 + page.texts[0].others.length;
    assert.equal(html.match(/<h2>When (?:[^<{]|<code>[^<{]+<\/code>)+<\/h2>\n<h3>What it means<\/h3>/g)?.length, wordings, `${page.code}: a heading in words for each wording`);
    assert.equal(html.match(/<dl>/g).length, 1, `${page.code}: the printed lines are given once`);
  }
});

test("unknown-directive's page holds both fixes, each under its own heading", () => {
  const html = errorPage(pagesOf(real).find(({ code }) => code === 'unknown-directive'));
  assert.match(html, /<h2>When a directive loader is wired<\/h2>[^]*<p>The loader declined it — check the name, or its alias map\.<\/p>\n<h2>When no directive loader is wired<\/h2>[^]*<p>Wire its pack, or check the name\.<\/p>\n<h2>How it is printed<\/h2>/);
});
