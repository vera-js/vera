/**
 * **Every message in a package on the code system comes from its table** (2026-10-09). The sweep and the tables test
 * read REGISTERED codes; a message written inline is invisible to both — exactly what happened at first. So:
 *
 * 1. SOURCE: in a migrated package, no `throw new …Error(` and no `console.warn(`/`console.error(` takes a literal —
 *    its text comes through `misuse()` / `diagnostic()`, whose prose is the table's.
 * 2. BUNDLES: no table prose survives in the production bundle — what "development-only costs 0 B" rests on.
 *
 * MIGRATED holds every package that prints or throws (since 2026-10-09; the last test below holds it so).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, globSync } from 'node:fs';
import { join } from 'node:path';

/** A glob's matches with `/` on every platform (Windows answers `\`): the allow-lists here are written with `/`. */
const glob = (pattern, options) => globSync(pattern, options).map(posix);
import { fileURLToPath } from 'node:url';
import { DIRECTIVES, TABLES as LISTED, proseOf } from '../scripts/diagnostic-tables.mjs';
import { packageFiles } from '../scripts/packages.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { withoutComments } from './source-comments.mjs';

/** Every package's tables, directives' included (published by sync-diagnostics with its payloads, so listed apart). */
const TABLES = [...LISTED, DIRECTIVES];

const root = fileURLToPath(new URL('..', import.meta.url));
/**
 * `[package, a production bundle that carries its code]`. shared-utils is private and inlined: its own min bundle
 * exports every shared text and never ships, so it is checked through the renderer's, which inlines it.
 */
const MIGRATED = [
  ['components/chip-group', 'dist/*.min.js'],
  ['components/lightbox', 'dist/*.min.js'],
  ['components/scheduler', 'dist/*.min.js'],
  ['components/file-browser', 'dist/*.min.js'],
  ['components/split-view', 'dist/*.min.js'],
  ['components/data-grid', 'dist/*.min.js'],
  ['components/code-editor', 'dist/*.min.js'],
  ['components/markdown-editor', 'dist/*.min.js'],
  ['components/rich-text-editor', 'dist/*.min.js'],
  ['components/gradient-editor', 'dist/*.min.js'],
  ['components/color-picker', 'dist/*.min.js'],
  ['components/image-cropper', 'dist/*.min.js'],
  ['components/tour', 'dist/*.min.js'],
  ['components/repeater', 'dist/*.min.js'],
  ['components/menubar', 'dist/*.min.js'],
  ['components/signature-pad', 'dist/*.min.js'],
  ['components/carousel', 'dist/*.min.js'],
  ['components/toc', 'dist/*.min.js'],
  ['components/inline-edit', 'dist/*.min.js'],
  ['components/popover', 'dist/*.min.js'],
  ['components/hover-card', 'dist/*.min.js'],
  ['components/resizer', 'dist/*.min.js'],
  ['components/copy-button', 'dist/*.min.js'],
  ['components/mention-input', 'dist/*.min.js'],
  ['components/virtual-list', 'dist/*.min.js'],
  ['components/kanban', 'dist/*.min.js'],
  ['components/transfer-list', 'dist/*.min.js'],
  ['components/alert', 'dist/*.min.js'],
  ['components/toast', 'dist/*.min.js'],
  ['components/rating', 'dist/*.min.js'],
  ['components/radio-group', 'dist/*.min.js'],
  ['components/progress', 'dist/*.min.js'],
  ['components/avatar', 'dist/*.min.js'],
  ['components/range', 'dist/*.min.js'],
  ['components/format-number', 'dist/*.min.js'],
  ['components/local-time', 'dist/*.min.js'],
  ['components/relative-time', 'dist/*.min.js'],
  ['components/table', 'dist/*.min.js'],
  ['components/sortable-list', 'dist/*.min.js'],
  ['components/otp-input', 'dist/*.min.js'],
  ['components/tag-input', 'dist/*.min.js'],
  ['components/file-input', 'dist/*.min.js'],
  ['components/listbox', 'dist/*.min.js'],
  ['components/command-palette', 'dist/*.min.js'],
  ['components/combobox', 'dist/*.min.js'],
  ['components/time-picker', 'dist/*.min.js'],
  ['components/calendar', 'dist/*.min.js'],
  ['components/date-picker', 'dist/*.min.js'],
  ['components/notification-center', 'dist/*.min.js'],
  ['components/checkbox', 'dist/*.min.js'],
  ['components/switch', 'dist/*.min.js'],
  ['components/tree', 'dist/*.min.js'],
  ['components/toolbar', 'dist/*.min.js'],
  ['components/dialog', 'dist/*.min.js'],
  ['components/menu', 'dist/*.min.js'],
  ['components/tooltip', 'dist/*.min.js'],
  ['components/error-summary', 'dist/*.min.js'],
  ['components/tabs', 'dist/*.min.js'],
  ['components/button', 'dist/*.min.js'],
  ['components/spinner', 'dist/*.min.js'],
  ['components/input', 'dist/*.min.js'],
  ['components/kbd', 'dist/*.min.js'],
  ['components/field', 'dist/*.min.js'],
  /** Every hook's bundle: anchor, labeled and roving-focus print, through the one package's tables. */
  ['hooks', 'dist/*.min.js'],
  ['core', 'dist/vera.min.js'],
  ['styles', 'dist/vera-styles.min.js'],
  /** Every renderer entry ships its own bundle — tag, keyed, slots… — so every one is checked. */
  ['renderer', 'dist/*.min.js'],
  ['shared-utils', '../renderer/dist/vera-renderer.min.js'],
  ['router', 'dist/vera-router.min.js'],
  ['inserts', '../core/dist/vera.min.js'],
  ['components/select', 'dist/*.min.js'],
  ['components/icon', 'dist/*.min.js'],
  ['hmr', 'dist/*.min.js'],
  ['lite', 'dist/vera-lite.min.js'],
  ['static', 'dist/vera-static.min.js'],
  ['autoloader', 'dist/*.min.js'],
  /** Both: the standalone loader AND the compiler a buildless page fetches — neither may carry a sentence (3d). The
   *  words Node and Vite read are `dist/node/`, outside this glob by design. */
  ['jsx', 'dist/*.min.js'],
  /** Motion's own bundles AND every directives one: the pack inlines @verajs/motion, and the table it hands the engine
   *  must be dead there too. */
  ['motion', ['dist/*.min.js', '../directives/dist/*.min.js']],
  /** Every directives bundle — the engine and each pack. */
  ['directives', 'dist/*.min.js'],
  /** Node-only, compiled per file, no `__DEV__`: its words ship by design, so there is no production bundle to check. */
  ['ssr', null],
  /** A command, whose words are its output. */
  ['check', null],
];
/**
 * Error ROUTING, not messages (the migration plan excludes it): `reportUncaught` prints the caller's sentence beside an
 * error it forwards. Counted, so a second inline call in the file is a deliberate edit, not a free pass.
 */
const ROUTING = new Map([
  /** The standalone loader forwards the compiler's warning, which already carries its code. */
  ['packages/jsx/src/standalone.ts', 1],
]);
/**
 * **The ssr shim's platform imitations** — throws that reproduce an error the BROWSER throws (`Failed to execute
 * 'appendChild' on 'Node'…`, `Illegal constructor`): a DOM answering differently from the platform is the worst bug that
 * package has, so they stay the platform's words, off the code system. Counted per file, and pinned platform-exact by
 * class and name in tests/ssr-imitations-differential.test.mjs (2026-10-09).
 */
const IMITATIONS = new Map([
  ['packages/ssr/src/vera/views.ts', 1],
  ['packages/ssr/src/vera/shim.ts', 3],
  /** The Node base's two WebIDL helpers (a non-node, a missing argument) and three `Illegal constructor`s (Node,
   *  CharacterData, an element no creation path made), since 2026-10-09; the per-method messages were four of the five.
   *  `insertAdjacentElement`'s own, of what is no element, since 2026-12-30. */
  ['packages/ssr/src/vera/nodes.ts', 7],
  ['packages/ssr/src/vera/events.ts', 1],
  ['packages/ssr/src/vera/stylesheets.ts', 2],
]);
/**
 * **Programmer contracts** — throws that state, by name and in words, what an API refuses from the code calling it.
 * Thrown, never printed; counted per file so a new one is a deliberate edit. Empty since 2026-12-09: its only entries
 * were the old CMS package's, removed from this repository (Vera CMS is its own project).
 */
const NAMED = new Map([]);
/** **What a command says of itself in a terminal**, and the reasons a sentence of its table quotes. Counted per file. */
const COMMAND = new Map([
  /** How it was called: a second folder, no folder, and the line that prints either with the usage. */
  ['packages/check/src/cli.ts', 3],
  /** Why a browser ignores a map, thrown beside the JSON parser's own reasons: `check-import-map-ignored` quotes it. */
  ['packages/check/src/import-map.ts', 5],
]);
/** A leading `'%s'` is the format, never the message (`tests/console-format-strings.test.mjs`): the line is after it. */
const INLINE = /(?:throw new \w*Error|console\.(?:warn|error))\(\s*(?:'%s',\s*)?(?!'%s')[`'"]/g;

/** Each migrated package's own codes, for telling a bare production code from inline prose. */
const OWN = new Map();
for (const [name] of MIGRATED) {
  const own = {};
  for (const file of TABLES.find((entry) => entry.name === name).tables)
    Object.assign(own, proseOf(await import(new URL(`../packages/${name}/${file}`, import.meta.url).href)));
  OWN.set(name, own);
}

for (const [name, bundle] of MIGRATED) {
  test(`${name}: no inline message — every throw and warning goes through its table`, () => {
    /** A demo's words are its page's own, and no bundle has them. */
    const files = glob(`packages/${name}/src/**/*.ts`, { cwd: root }).filter((file) => !/(?:diagnostics|demo)\.ts$/.test(file));
    assert.ok(files.length > 0, 'CONTROL: the package has sources');
    const inline = [];
    for (const file of files) {
      const text = withoutComments(readFileSync(join(root, file), 'utf8'));
      /**
       * A production line that IS a bare code from this package's table (`[vera] router-redirect-loop: …`, or a thrown
       * `name: <code>`) is the code system at its cheapest — Brian's byte rule keeps it where the link costs bytes —
       * so it is not inline prose. Anything else is.
       */
      const found = [...text.matchAll(INLINE)]
        .filter((match) => {
          const code = /^[`'"](?:\[vera\] |[a-zA-Z]+: )([a-z][a-z0-9-]*)(?=[:`'"])/.exec(text.slice(match.index + match[0].length - 1))?.[1];
          return code === undefined || !(code in OWN.get(name));
        })
        .map((match) => `${file}:${text.slice(0, match.index).split('\n').length}`);
      if ((ROUTING.get(file) ?? IMITATIONS.get(file) ?? NAMED.get(file) ?? COMMAND.get(file)) === found.length) continue;
      inline.push(...found);
    }
    assert.deepEqual(inline, [], 'a message written inline — put its text in the package table and raise it by code');
  });

  test(`${name}: no table prose survives in the production bundle`, { skip: bundle === null && 'no production bundle — its words ship by design' }, async () => {
    /** Its own tables AND the shared one — a package raising `SHARED['x']` must not ship that prose either. */
    const { tables } = TABLES.find((entry) => entry.name === name);
    const entries = [];
    for (const [owner, files] of [[name, tables], ['shared-utils', ['src/diagnostics.ts']]])
      for (const file of files) entries.push(...Object.entries(proseOf(await import(new URL(`../packages/${owner}/${file}`, import.meta.url).href))));
    const bundles = [bundle].flat().flatMap((one) => glob(join('packages', name, one), { cwd: root }));
    assert.ok(bundles.length > 0, `CONTROL: ${bundle} matched a bundle`);
    const min = bundles.map((file) => readFileSync(join(root, file), 'utf8')).join('\n');
    assert.ok(entries.length > 0, 'CONTROL: the table has entries');
    const leaked = [];
    let checked = 0;
    for (const [code, prose] of entries) {
      /**
       * The LONGEST fixed stretch of the first sentence, between its parameters — not the stretch before the first one:
       * a sentence that OPENS with a parameter (`${name} needs a value.`) had an empty prefix, was skipped, and a
       * mutation that shipped its words to production stayed green (2026-10-09).
       */
      const [sentence] = prose('\u0000', '\u0000', '\u0000', '\u0000');
      const fragment = sentence.split('\u0000').map((part) => part.trim()).sort((a, b) => b.length - a.length)[0].slice(0, 32).trim();
      if (fragment.length < 12) continue;
      checked++;
      if (min.includes(fragment)) leaked.push(`${code}: "${fragment}"`);
    }
    assert.ok(checked >= entries.length / 2, `CONTROL: ${checked} of ${entries.length} entries had a fragment to look for`);
    assert.deepEqual(leaked, [], 'table prose reached the production bundle — reference it only behind __DEV__');
  });
}

/**
 * **The bare-code production form is one exact shape, enforced, not habitual** (2026-10-09). Where the byte
 * rule keeps a production line to its code, it is written by hand at each site, so this pins the format across every
 * migrated package: a literal that begins `[vera] <code>` continues with `: ` (its subject) or ends there; a thrown
 * `name: <code>` ends there. Any other continuation is a second format a user would have to learn. Every code in every
 * table counts — a misspelled one is not a code, and is caught by the inline check above.
 */
test('every bare production code line has the one shape: `[vera] <code>` + (`: subject` | end), or `name: <code>`', async () => {
  const known = new Set();
  for (const entry of TABLES)
    for (const file of entry.tables)
      for (const code of Object.keys(proseOf(await import(new URL(`../packages/${entry.name}/${file}`, import.meta.url).href)))) known.add(code);
  assert.ok(known.size >= 80, `CONTROL: ${known.size} codes`);
  const lines = [];
  const malformed = [];
  for (const [name] of MIGRATED)
    for (const file of glob(`packages/${name}/src/**/*.ts`, { cwd: root }).filter((path) => !path.endsWith('diagnostics.ts'))) {
      const text = withoutComments(readFileSync(join(root, file), 'utf8'));
      for (const match of text.matchAll(/[`'"](?:\[vera\] |[a-zA-Z]+: )([a-z][a-z0-9-]*)([^`'"]?)/g)) {
        if (!known.has(match[1])) continue;
        const bracketed = match[0].slice(1).startsWith('[vera] ');
        const next = match[2];
        lines.push(`${file}: ${match[0]}`);
        const ok = bracketed ? next === '' || (next === ':' && text[match.index + match[0].length] === ' ') : next === '';
        if (!ok) malformed.push(`${file}: ${JSON.stringify(text.slice(match.index, match.index + 50))}`);
      }
    }
  assert.ok(lines.length >= 6, `CONTROL: the six known bare lines were found — ${lines.join(' | ')}`);
  assert.deepEqual(malformed, [], 'a bare code line in another shape — `[vera] <code>: <subject>` or `[vera] <code>`, `name: <code>`');
});

/**
 * **"Every package gives every line a code" is true package by package** (2026-10-09). Every package whose
 * sources print or throw is MIGRATED above — its messages come from its table — and the exceptions are the counted
 * lists (ROUTING, IMITATIONS, NAMED), which the README and llms.txt name. The NOT_YET list emptied when
 * the last package migrated and is gone: a new package that prints joins MIGRATED, or this goes red.
 */

/**
 * **Does this source print or throw?** Every spelling the language allows: `throw Error(` without `new` is legal and
 * common, and whitespace before the parenthesis is legal too, so a pattern written for one spelling passed the others.
 * Comments are blanked first, so a sentence about `console.warn` is not a call, and they are found by the shared PARSE
 * (withoutComments, `source-comments.mjs`): a regex stripper took a `/*` inside a string for an opener and deleted the
 * code up to the next doc comment's close, so a print there was invisible (router's diagnostics.ts holds such a string).
 */
const PRINTS = /console\s*\.\s*(?:warn|error)\s*\(|throw\s+(?:new\s+)?\w*Error\s*\(/;
const prints = (text) => PRINTS.test(withoutComments(text));

test('CONTROL: the printing detector sees every spelling of a print or a throw, and nothing that is not one', () => {
  for (const call of ['console.warn(x)', 'console.error(x)', 'console.warn (x)', 'console .warn(x)', 'throw new Error(x)', 'throw Error(x)', 'throw new TypeError(x)', 'throw RangeError (x)', 'throw  new  Error(x)'])
    assert.equal(prints(`const a = 1;\nif (a) ${call};`), true, call);
  for (const near of ['// console.warn(x)', '/* throw new Error(x) */', 'console.warnings(x)', 'throwError(x)', 'console.log(x)', 'throw x', 'const e = new Error(x)'])
    assert.equal(prints(`const a = 1;\n${near};`), false, near);
  /** Comment-like text inside a string, a template or a regex is code, never a comment: the print after it still counts. */
  for (const opener of ["const s = '/*x';", 'const s = `/*${1}`;', 'const r = /\\/\\*/;', "const s = '// x';"])
    assert.equal(prints(`${opener}\nconsole.warn(s);\n/** doc */\nexport const b = 2;`), true, opener);
});

test('every package that prints or throws is on the code system', () => {
  /**
   * A package's name is its path under `packages/` (`packages/components/select` → `components/select`), as MIGRATED
   * names it. The last segment alone (this read `select`) never matched a nested package's row (2026-11-21).
   */
  const printing = packageFiles('src')
    .filter((src) => globSync(`${src}/**/*.ts`, { cwd: root }).some((file) => prints(readFileSync(join(root, file), 'utf8'))))
    .map((src) => src.slice('packages/'.length, -'/src'.length));
  assert.ok(printing.length >= 10, `CONTROL: ${printing.length} packages print`);
  const migrated = new Set(MIGRATED.map(([name]) => name));
  const missing = printing.filter((name) => !migrated.has(name));
  /** The fix is pure copy: both lines a package needs, in the shape and place each file keeps them. */
  const how = missing.map((name) =>
    `${name}: add  ['${name}', 'dist/*.min.js'],  to MIGRATED in this file, and  { name: '${name}', tables: ['src/diagnostics.ts'], sources: SOURCES },  to LISTED in scripts/diagnostic-tables.mjs (before the styles entry), with its PROSE in ${name}/src/diagnostics.ts`
  );
  assert.deepEqual(missing, [], `a package prints or throws uncoded — migrate it onto its table:\n  ${how.join('\n  ')}`);
});

test('every package in MIGRATED has its tables listed, so its codes are paired with their entries', () => {
  /**
   * MIGRATED checks a package's production bundle for words; only a TABLES entry (or directives' own) makes
   * diagnostics-tables pair the codes its source raises with its PROSE. A package in the first and not the second
   * passed both suites with its codes never paired.
   */
  const listed = new Set([...LISTED.map(({ name }) => name), DIRECTIVES.name]);
  assert.ok(listed.size >= 10, `CONTROL: ${listed.size} packages have tables`);
  assert.deepEqual(MIGRATED.map(([name]) => name).filter((name) => !listed.has(name)), [], 'add each to LISTED in scripts/diagnostic-tables.mjs');
});
