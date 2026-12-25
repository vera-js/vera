/**
 * **Public source names no private pointer** (R5, 2026-11-12). Source comments ship in every development bundle and in
 * the public repository, so a comment that points at private material, or at a label only a private tracker explains,
 * says nothing to its reader and something to a stranger: a register id (`D14b`, `R4`, `C10`), a session's name
 * (`vera-5a`), a private path (`.probe/`, `internal/`), a design-document name, a tracker phrase ("Option (c)",
 * "PROBE (", "Step 2 ("), or an audit run's code (`arc-2 run 3`, `run-26`). A comment states the fact instead; a ruling reads "Brian's ruling, <date>".
 *
 * Every package is held at zero. A term the pattern also matches that is the real word is allowed by EXACT occurrence
 * (file and text), never by pattern, so a new occurrence of it is still read before it is allowed. The comments come
 * from a full parse (`source-comments.mjs`), so code and strings are never read.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { comments } from './source-comments.mjs';
import { POINTER, pointers } from './private-pointers.mjs';
import { fsPath } from '../scripts/fs-path.mjs';
import { packageFiles } from '../scripts/packages.mjs';

/**
 * File, then the exact comment line, each read before it was let in: the real words the pattern also matches (Unicode's
 * C0 and C1 control sets, the F4 and F10 keys). **An entry whose line is gone fails the suite**, so a fixed line cannot leave a dead allowance behind
 * to excuse the same text silently if it returns.
 */
const ALLOWED = new Set([
  "packages/components-utils/src/picker.ts|   * The keys that open the engine's own picker in a date or time field: Space, Alt+ArrowDown and F4, in one engine or",
  "packages/components/date-picker/src/date-picker/serve.ts|   * The keys that open the engine's own picker in the field: Space in Chromium and Firefox, Alt+ArrowDown and F4 in",
  "packages/components/rich-text-editor/src/rich-text-editor/serve.ts|   * Alt+F10 from the editor goes to the toolbar's first control that is shown and can be pressed, wherever the page put the toolbar (TinyMCE",
  "packages/shared-utils/src/markup-grammar.ts| * matters: leading C0 controls and spaces are stripped, ASCII tab, LF and CR are removed anywhere, and",
  "packages/ssr/src/vera/escaping.ts| * URL Standard's parser reads a scheme: leading C0 controls and spaces stripped, ASCII tab, LF and CR",
  "packages/ssr/src/vera/escaping.ts| * The C1 numbers a parser reads as Windows-1252: `&#128;` is `€`, not U+0080. The HTML standard's table, by",
  "packages/ssr/src/vera/escaping.ts| * surrogate or an out-of-range value is U+FFFD, and 0x80–0x9F map through `C1`. `String.fromCodePoint` THROWS past",
]);

test('CONTROL: planted pointers are found, after a regex and a template too; code, strings and the real C0 are not', () => {
  const hard = 'const r = /a\\/b`/g;\nconst t = `x ${1 / 2} y`;\n/** decided in D14b, see .probe/x and vera-5a; Option (c) */\nconst b = 2;\n';
  assert.deepEqual(pointers(hard).map((p) => p.token), ['D14b', '.probe/', 'vera-5a', 'Option (c)']);
  const clean = "const D14b = 1;\nconst s = 'R4 vera-5a .probe/';\n/** Brian's ruling, 2026-11-11 */\nconst a = 1;\n";
  assert.deepEqual(pointers(clean), []);
});

test('CONTROL: every form the pattern gained is found, and its near-misses are not', () => {
  const planted = [
    ['ledger ids', '/** F1, S4 and M1 */', ['F1', 'S4', 'M1']],
    ['work-ledger ids and a bar', '/** L99, W99 and BAR99 */', ['L99', 'W99', 'BAR99']],
    ['a session name with js', '/** asked vera-js-c1 */', ['vera-js-c1']],
    ['an attribution with a date', '/** the guard (d7, 2026-11-20) */', ['(d7, 2026-11-20)']],
    ["an attribution with 's", "/** the guard (d7's find) */", ["(d7's find)"]],
    ['an attribution wrapped across lines', '/**\n * the guard (d7,\n * 2026-11-20).\n */', ['(d7,\n * 2026-11-20)']],
    ["a long session name with 's", "/** the guard (vera-js-73's find) */", ["(vera-js-73's find)"]],
    ['a private document by name', '/** as MODULAR-X rules, and BATCH-X-4 and PLAN-X-9 say */', ['MODULAR-X', 'BATCH-X', 'PLAN-X']],
    ['an audit run, wrapped', '/**\n * server-side only (arc-2 run 3), found by the run-26 probe (run 25)\n */', ['arc-2 run 3', 'run-26', '(run 25)']],
  ];
  for (const [what, comment, tokens] of planted)
    assert.deepEqual(pointers(`${comment}\nconst a = 1;\n`).map((p) => p.token), tokens, what);
  const near = "/** vera-js/vera, F12-2, S4.1, (be's way), (ab, 2026-11-20), (Brian, 2026-11-20), run 2 renders, a dry-run, an arc, L1, W3C, L10n, a BARE word, a PLAN of record, CODE-PRINCIPLES */\nconst a = 1;\n";
  assert.deepEqual(pointers(near).map((p) => p.token), [], 'the repository slug, a range, a decimal, a word, no digit, a person, the verb run, the word arc, one digit, a standard body, i18n shorthand, a word starting BAR, a plain word plan, a public doc');
});

/** Every package source file's pointers against `allowed`: what is not allowed, and what is allowed but no longer there. */
const scan = (allowed) => {
  const hits = [];
  const used = new Set();
  const files = packageFiles('src/**/*.ts');
  let read = 0;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    read += comments(text).length;
    for (const p of pointers(text)) {
      const key = `${file}|${p.text}`;
      if (allowed.has(key)) used.add(key);
      else hits.push(`${file}:${p.line} [${p.token}] ${p.text.trim().slice(0, 110)}`);
    }
  }
  return { hits, stale: [...allowed].filter((key) => !used.has(key)), files: files.length, read };
};

test('no package source comment holds a private pointer, and every allowance is still needed', () => {
  const { hits, stale, files, read } = scan(ALLOWED);
  /** The floor: an empty walk would pass an empty list. Every package's sources and thousands of comments are read. */
  assert.ok(files > 100 && read > 2000, `the scan read ${files} files and ${read} comments: the walk is broken, not the source`);
  assert.deepEqual(hits, [], `state the fact instead of the label:\n  ${hits.join('\n  ')}`);
  assert.deepEqual(stale, [], 'an allowance whose line is gone: remove it, so the same text is read again if it returns');
});

test('CONTROL: an allowance for a line that does not exist is reported stale', () => {
  const planted = 'packages/core/src/index.ts| * a line no file holds (S9)';
  assert.deepEqual(scan(new Set([...ALLOWED, planted])).stale, [planted]);
});

/**
 * **The workflows are public too** (2026-12-06): a comment in `.github/workflows/*.yml` named a private document, and
 * the scan above reads only package sources. A YAML comment is a `#` at a line's start or after a space, to the line's
 * end (a `run:` script's comments included). Allowed by exact line, as above.
 */
const WORKFLOW_ALLOWED = new Set([
  // the private clone named as a directory the linter once read, not a document: the layout, not a pointer
  'ci.yml|      # Clean since it stopped linting dist/ and the private internal/ clone, which buried the real',
]);
const workflowComments = (text) => text.split('\n').flatMap((line, i) => {
  const m = line.match(/(?:^|\s)#.*$/);
  return m ? [{ line: i + 1, text: line, comment: m[0] }] : [];
});
const scanWorkflows = (allowed, extra = []) => {
  const dir = `${fsPath(new URL('../.github/workflows/', import.meta.url))}/`;
  const files = [...readdirSync(dir).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(dir + f, 'utf8')]), ...extra];
  const hits = [];
  const used = new Set();
  let read = 0;
  for (const [file, text] of files)
    for (const c of workflowComments(text)) {
      read++;
      for (const m of c.comment.matchAll(POINTER)) {
        const key = `${file}|${c.text}`;
        if (allowed.has(key)) used.add(key);
        else hits.push(`${file}:${c.line} [${m[0]}] ${c.text.trim().slice(0, 110)}`);
      }
    }
  return { hits, stale: [...allowed].filter((key) => !used.has(key)), files: files.length, read };
};

test('no workflow comment holds a private pointer, and every allowance is still needed', () => {
  const { hits, stale, files, read } = scanWorkflows(WORKFLOW_ALLOWED);
  assert.ok(files >= 2 && read > 50, `the scan read ${files} workflows and ${read} comment lines: the walk is broken`);
  assert.deepEqual(hits, [], `state the fact instead of the pointer:\n  ${hits.join('\n  ')}`);
  assert.deepEqual(stale, [], 'an allowance whose line is gone: remove it');
});

test('CONTROL: a planted workflow pointer is found, a URL fragment and a quoted # are not', () => {
  const planted = ['planted.yml', 'on: push\n# see internal/docs/X.md\nrun: echo "a#b" # ok here\nurl: https://x.dev/#internal\n'];
  assert.deepEqual(scanWorkflows(new Set(), [planted]).hits.filter((h) => h.startsWith('planted.yml')), ['planted.yml:2 [internal/] # see internal/docs/X.md']);
});

/**
 * **The suites are public too, held by a ratchet** (2026-12-06). A test's comment is read by anyone who opens the repo, and
 * the source scan above never read tests/: a survey found 100 pointers in 67 test files (register ids, run codes, a
 * session name, private paths; a few are real words the pattern also matches, as `F2` the key). Clearing them is its own
 * work, file by file, so each file's count is pinned and can only go DOWN: a new pointer fails, and a cleaned file fails
 * until its pin is lowered (as the IIFE and detached-comment pins do). The two pointer-test files hold planted pointers
 * by design and are not read.
 */
const TEST_SKIP = new Set(['tests/private-pointers.mjs', 'tests/no-private-pointers.test.mjs']);
const TEST_PINS = {
  'tests/autoloader.test.mjs': 1,
  'tests/browser/file-browser-page.test.js': 3,
  'tests/browser/hydration-bindings.test.js': 1,
  'tests/browser/r4-cross-window.test.js': 1,
  'tests/browser/static.test.js': 2,
  'tests/cdn-references.test.mjs': 1,
  'tests/component-tokens.test.mjs': 2,
  'tests/computed.test.mjs': 1,
  'tests/core-computed-lifetime.test.mjs': 2,
  'tests/core-hold-fanin.test.mjs': 2,
  'tests/core-lists-no-renderer.test.mjs': 1,
  'tests/core-namespaced-tags.test.mjs': 1,
  'tests/core-store-array-own-accessor.test.mjs': 1,
  'tests/core-store-nonextensible-children.test.mjs': 1,
  'tests/core-store-refused-both.test.mjs': 1,
  'tests/core-store-refused-same.test.mjs': 2,
  'tests/core-store-unwired-collections.test.mjs': 1,
  'tests/core-store-wired-late.test.mjs': 1,
  'tests/core-subscription-sweep.test.mjs': 1,
  'tests/dangerous-binding-matrix.test.mjs': 2,
  'tests/diagnostics-convention.test.mjs': 4,
  'tests/diagnostics-table.test.mjs': 1,
  'tests/diagnostics-tables.test.mjs': 1,
  'tests/doc-comments-attached.test.mjs': 1,
  'tests/docs-diagnostic-claims.test.mjs': 2,
  'tests/docs-imports.test.mjs': 1,
  'tests/docs-public-exports.test.mjs': 1,
  'tests/docs-removed-apis.test.mjs': 2,
  'tests/fixtures/ssr/automatic-list-ssr-counted.js': 1,
  'tests/fixtures/ssr/automatic-list-ssr.js': 1,
  'tests/fuzz-seeds.mjs': 2,
  'tests/hmr-vite.test.mjs': 1,
  'tests/hydrate-automatic-lists.test.mjs': 2,
  'tests/hydrate-namespaces.test.mjs': 1,
  'tests/hydrate-slots.test.mjs': 1,
  'tests/hydrate.test.mjs': 1,
  'tests/insert-failure-contract.test.mjs': 1,
  'tests/jsx-line.mjs': 1,
  'tests/jsx.test.mjs': 1,
  'tests/keyed-duplicate-key.test.mjs': 1,
  'tests/lite-placement-fuzz.test.mjs': 1,
  'tests/minifier-iife-sites.test.mjs': 1,
  'tests/module-descriptors.test.mjs': 1,
  'tests/multi-window.test.mjs': 1,
  'tests/new-package-output.test.mjs': 3,
  'tests/package-structure.test.mjs': 13,
  'tests/reactivity-graph.test.mjs': 1,
  'tests/renderer-slots.test.mjs': 2,
  'tests/renderer-two-cores.test.mjs': 1,
  'tests/router-base-path.test.mjs': 1,
  'tests/router-battery.test.mjs': 2,
  'tests/router-guards.test.mjs': 1,
  'tests/router-route-data.test.mjs': 1,
  'tests/spread-ssr.test.mjs': 1,
  'tests/spread.test.mjs': 1,
  'tests/ssr-coded-diagnostics.test.mjs': 1,
  'tests/ssr-collections-roundtrip.test.mjs': 1,
  'tests/ssr-concurrency-stress.test.mjs': 1,
  'tests/ssr-dom-differential.test.mjs': 2,
  'tests/ssr-dom-name-controls.test.mjs': 1,
  'tests/ssr-nested-attribute-names.test.mjs': 1,
  'tests/ssr-parse-differential.test.mjs': 2,
  'tests/ssr-slot-assignment-parity.test.mjs': 1,
  'tests/ssr-tree-sequence-fuzz.test.mjs': 1,
  'tests/tier-parity-fixes.test.mjs': 1,
  'tests/url-sinks.test.mjs': 1,
};
const TEST_TOTAL = 99;
const testCounts = () => {
  const root = fsPath(new URL('..', import.meta.url));
  const files = execFileSync('git', ['ls-files', 'tests'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => /\.m?js$/.test(f) && !TEST_SKIP.has(f));
  const counts = {};
  for (const f of files) {
    const n = pointers(readFileSync(`${root}/${f}`, 'utf8')).length;
    if (n > 0) counts[f] = n;
  }
  return { counts, files: files.length };
};
const ratchet = (counts, pins) => {
  const rose = [];
  const fell = [];
  for (const f of new Set([...Object.keys(pins), ...Object.keys(counts)])) {
    const now = counts[f] ?? 0;
    const pin = pins[f] ?? 0;
    if (now > pin) rose.push(`${f}: ${now} now, pinned ${pin}`);
    else if (now < pin) fell.push(`${f}: ${now} now, pinned ${pin}`);
  }
  return { rose, fell };
};

test('no test file holds more private pointers than its pin, none holds fewer, and the pins total as pinned', () => {
  const { counts, files } = testCounts();
  assert.ok(files > 1000, `the scan read ${files} test files: the listing is broken`);
  const { rose, fell } = ratchet(counts, TEST_PINS);
  assert.deepEqual(rose, [], `a pin can only go down: state the fact instead of the label\n  ${rose.join('\n  ')}`);
  assert.deepEqual(fell, [], `lower the pin in TEST_PINS to the new count\n  ${fell.join('\n  ')}`);
  assert.equal(Object.values(TEST_PINS).reduce((a, b) => a + b, 0), TEST_TOTAL, 'the pins total TEST_TOTAL: lower it with them');
});

test('CONTROL: the ratchet reads a new pointer as risen and a cleaned file as fallen, and the new names are found', () => {
  assert.deepEqual(ratchet({ 'a.mjs': 2, 'b.mjs': 1 }, { 'a.mjs': 1, 'b.mjs': 2 }), { rose: ['a.mjs: 2 now, pinned 1'], fell: ['b.mjs: 1 now, pinned 2'] });
  assert.deepEqual(ratchet({ 'c.mjs': 1 }, {}).rose, ['c.mjs: 1 now, pinned 0'], 'a file with no pin is pinned at 0');
  const named = '/** NOTES-X-2001-01-01, X-DESIGN, BAR-X and the WORK-LEDGER */\nconst a = 1;\n';
  assert.deepEqual(pointers(named).map((p) => p.token), ['NOTES-X-2001-01-01', '-DESIGN', 'BAR-X', 'WORK-LEDGER']);
  const near = '/** docs/BROWSER-LEDGER.md, 2001-01-01, DESIGNS, a BARE word, a bar-x */\nconst a = 1;\n';
  assert.deepEqual(pointers(near).map((p) => p.token), [], 'the public ledger, a bare date, a word, a lowercase bar');
});
