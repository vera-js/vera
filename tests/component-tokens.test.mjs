/**
 * **Every component's look reads the shared tokens, with the shared defaults** (Brian, 2026-11-25: "super modern, sleek,
 * elegant... completely customizable"; the contract is `packages/components-utils/src/tokens.ts`). Read from each
 * component's source, comments stripped:
 *
 * - every `--vera-*` name is one of the shared fifteen, a component's own (`--vera-<component>-…`), or private
 *   (`--_vera-…`): a sixteenth token is a contract change, made in tokens.ts first;
 * - every read of a shared token through a literal `var(--vera-<name>, <default>)` carries exactly tokens.ts's default
 *   (the simplest way to hold that is to write the constant: `${ACCENT}`), so two components can never disagree on
 *   what an unset accent looks like, or a mix of `currentColor` alone, for a part that follows its text's color;
 * - no raw color (hex, rgb()/hsl()/oklch()/oklab()/color(), a color name) outside a token's default, shared or the
 *   component's own (`var(--vera-dialog-backdrop, rgb(0 0 0/.45))`): a theme value is a token. System colors (Canvas,
 *   CanvasText, Highlight…) are forced colors' own and pass;
 * - its surface's `tokens` lists exactly the custom properties its look reads (the shared constants it imports, and
 *   any name it writes), so the manifest tells an app every name it can set.
 *
 * Three lists hold what is not a fault, each with its reason, and each refused when it no longer applies: DATA (files whose
 * raw colors are values, by their exact count), READS_OF (another component's token a look must read) and DRAWS_NOTHING.
 *
 * A component not yet moved onto the tokens is listed in NOT_YET, by name, and skipped; a listed component that already
 * passes is refused, so the list only shrinks.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withoutComments } from './source-comments.mjs';
import { posix } from '../scripts/fs-path.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOKENS_SOURCE = join(ROOT, 'packages/components-utils/src/tokens.ts');

/** The shared tokens, read from tokens.ts's own constants: name → its full `var(--vera-name,default)` text. */
export const sharedTokens = (text) => {
  const tokens = new Map();
  for (const [, constant, value] of text.matchAll(/export const ([A-Z_]+) = (?:'([^']*)'|`[^`]*`);/g)) {
    if (!value) continue;
    /** tokens.ts holds the shared custom properties only: anything else it exports is named, not read as a token. */
    const name = /^var\(--vera-([a-z-]+),/.exec(value)?.[1];
    if (name === undefined) throw new Error(`tokens.ts exports ${constant}, which is not a var(--vera-*) token`);
    tokens.set(name, value);
  }
  /** FOCUS is a template (it embeds ACCENT): its name only; its default is the accent's, checked through ACCENT. */
  for (const [, name] of text.matchAll(/export const [A-Z_]+ = `var\(--vera-([a-z-]+),/g)) tokens.set(name, null);
  return tokens;
};

test('PLANT: tokens.ts exporting something that is not a token is named by sharedTokens', () => {
  assert.equal(sharedTokens("export const ACCENT = 'var(--vera-accent,blue)';").get('accent'), 'var(--vera-accent,blue)', 'CONTROL: a token is read');
  assert.throws(() => sharedTokens("export const SHOWN = ':is(:not([hidden]))';"), /tokens\.ts exports SHOWN, which is not a var\(--vera-\*\) token/);
});

/** Each `var(--vera-<name>,<fallback>)` in `text`, with its whole text, parentheses balanced. */
export const tokenReads = (text) => {
  const reads = [];
  for (const match of text.matchAll(/var\(\s*--vera-([a-z][a-z0-9-]*)\s*,/g)) {
    let depth = 0;
    let end = match.index;
    for (; end < text.length; end++) {
      if (text[end] === '(') depth++;
      else if (text[end] === ')' && --depth === 0) break;
    }
    reads.push({ name: match[1], whole: text.slice(match.index, end + 1).replace(/\s+/g, ' ').replace(/,\s/g, ',') });
  }
  return reads;
};

const RAW_COLOR =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\(|\b(?:red|blue|green|black|white|gray|grey|orange|purple|pink|yellow|cyan|magenta|silver|maroon|navy|teal|olive|aqua|fuchsia|lime)\b(?=\s*[;)\s!,])/;

/**
 * The one other default a shared token may have: a mix of `currentColor` (kbd's key border, spinner's track), so the
 * part follows ANY text it sits in (a key in a red error, a spinner on an accent button), which two schemes cannot. An
 * app's token still wins; only the default differs. Nothing but `currentColor` and `transparent` may be mixed.
 */
const FOLLOWS_TEXT = /^var\(--vera-[a-z-]+,color-mix\(in [a-z]+,currentColor [0-9.]+%,transparent\)\)$/i;

/** No token: a button's own `command`, which the platform wants to start with two dashes. */
const COMMANDS = ['toggle'];

/** What a component's sources break, as readable lines (empty: it is on the tokens). */
export const breaches = (component, files, tokens, { data = new Map(), readsOf = [] } = {}) => {
  const out = [];
  for (const [file, raw] of files) {
    /** Each shared default is removed before the raw-color scan, so only colors outside them remain. */
    let rest = raw;
    for (const name of new Set([...raw.matchAll(/--vera-([a-z][a-z0-9-]*)/g)].map((m) => m[1]))) {
      if (!tokens.has(name) && !COMMANDS.includes(name) && !name.startsWith(`${component}-`) && !readsOf.includes(name)) out.push(`${file}: --vera-${name} is not a shared token nor ${component}'s own`);
    }
    for (const read of tokenReads(raw)) {
      const shared = tokens.get(read.name);
      if (shared === undefined) {
        /** A component's own token: its default may be a raw color (it is still a token), so it leaves the scan. */
        if (read.name.startsWith(`${component}-`)) rest = rest.split(read.whole).join('');
        continue;
      }
      if (shared !== null && read.whole !== shared && !FOLLOWS_TEXT.test(read.whole))
        out.push(`${file}: ${read.whole} is not the shared ${shared}`);
      rest = rest.split(read.whole).join('');
    }
    for (const value of tokens.values()) if (value !== null) rest = rest.split(value).join('');
    if (data.has(file)) {
      const count = [...rest.matchAll(new RegExp(RAW_COLOR, 'g'))].length;
      if (count !== data.get(file)) out.push(`${file}: ${count} raw colors, ${data.get(file)} are listed as values`);
      continue;
    }
    const color = RAW_COLOR.exec(rest);
    if (color) out.push(`${file}: a raw color ${JSON.stringify(color[0])} outside a shared token`);
  }
  return out;
};

/** Each token constant's name in tokens.ts (`ACCENT`) → its custom property (`--vera-accent`). */
const constants = new Map(
  [...readFileSync(TOKENS_SOURCE, 'utf8').matchAll(/export const ([A-Z_]+) = ['`]var\(--vera-([a-z-]+),/g)].map(([, constant, name]) => [constant, `--vera-${name}`]),
);
/** The custom properties a component's look reads: the token constants it imports from components-utils (a look shared there imports them from tokens.ts), and every name it writes. */
export const readNames = (files) => {
  const names = new Set();
  for (const [, text] of files) {
    for (const [, list] of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(?:@verajs\/components-utils|\.\/tokens\.js)'/g))
      for (const item of list.split(',').map((s) => s.trim())) if (constants.has(item)) names.add(constants.get(item));
    /** One that ends in a hyphen is the start of a name made at runtime (popover's anchor names), which no page sets. */
    for (const [name] of text.matchAll(/--vera-[a-z][a-z0-9-]*/g)) if (!name.endsWith('-') && !COMMANDS.includes(name.slice('--vera-'.length))) names.add(name);
  }
  return [...names].sort();
};

/** Components whose look has not moved onto the tokens yet (W106/W108). A name leaves this list in its look's commit. */
const NOT_YET = [];

/**
 * Files whose raw colors are values and no theme: what a color is compared with, a ramp that shows every hue, the hatch over what is no color, the squares
 * under what has opacity, a handle's white and black edges, which must show on any color, and a signature file's ink, drawn into a file that leaves the page, where no token reaches. The exact count, so one more is asked about.
 */
const DATA = new Map([
  ['packages/components/color-picker/src/color-picker/color.ts', 2],
  ['packages/components/color-picker/src/color-picker/oklch.ts', 2],
  ['packages/components/color-picker/src/color-picker/parse.ts', 2],
  ['packages/components/color-picker/src/color-picker/sheet.structure.ts', 14],
  ['packages/components/color-picker/src/color-picker/sheet.ts', 2],
  ['packages/components/gradient-editor/src/gradient-editor/color.ts', 4],
  ['packages/components/gradient-editor/src/gradient-editor/sheet.structure.ts', 2],
  ['packages/components/gradient-editor/src/gradient-editor/sheet.ts', 2],
  ['packages/components/signature-pad/src/export.ts', 1],
]);

/** Another component's token a look must read: the group's overlap follows its avatars' size. */
const READS_OF = { 'avatar-group': ['avatar-size'] };

/** An attribute that only places what others draw, so it reads no token. */
const DRAWS_NOTHING = [];

/** Each component's look sources: every .ts under src except its demo and surface (data) and diagnostics (prose). */
const lookFiles = (name) => {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.ts') && !['demo.ts', 'surface.ts', 'surface.plain.ts', 'diagnostics.ts'].includes(entry.name))
        files.push([posix(path.slice(ROOT.length)), withoutComments(readFileSync(path, 'utf8'), entry.name)]);
    }
  };
  walk(join(ROOT, 'packages/components', name, 'src'));
  /** A look that components share, in components-utils, is read with each that imports it. */
  for (const [name, file] of [['suggestionLook', 'suggestion.ts'], ['CHOSEN', 'chosen-look.ts']]) {
    const shared = `packages/components-utils/src/${file}`;
    if (files.some(([, text]) => new RegExp(`\\b${name}\\b`).test(text))) files.push([shared, withoutComments(readFileSync(join(ROOT, shared), 'utf8'), file)]);
  }
  return files;
};

const components = readdirSync(join(ROOT, 'packages/components')).filter((name) => existsSync(join(ROOT, 'packages/components', name, 'src')));
const tokens = sharedTokens(readFileSync(TOKENS_SOURCE, 'utf8'));

test('CONTROL: the shared tokens are read from tokens.ts, all fifteen', () => {
  assert.deepEqual([...tokens.keys()].sort(), ['accent', 'accent-fg', 'bg', 'border', 'border-control', 'danger', 'fg', 'fg-muted', 'focus', 'hover', 'radius', 'shadow', 'success', 'surface', 'warning']);
  assert.ok(components.length >= 9, `CONTROL: ${components.length} components`);
});

test('CONTROL: every component has look sources, and the moved ones read the tokens (the scan reads the right files)', () => {
  for (const name of components) assert.ok(lookFiles(name).length >= 1, `${name}: no look sources found under src`);
  const reads = components.filter((name) => !NOT_YET.includes(name)).reduce((sum, name) => sum + readNames(lookFiles(name)).length, 0);
  assert.ok(reads >= 20, `only ${reads} token reads across the moved components: the scan is reading the wrong files`);
  assert.ok(lookFiles('select').length >= 4, `select: ${lookFiles('select').length} look sources (it has four or more)`);
});

test('CONTROL: breaches() names a wrong default, an unknown token, and a raw color; passes a shared read and an own token', () => {
  const accent = tokens.get('accent');
  const files = [
    ['a.ts', `x{color:var(--vera-accent,#7c3aed)}`],
    ['b.ts', `x{color:var(--vera-brand,red)}`],
    ['c.ts', `x{color:#123456}`],
    ['d.ts', `x{color:${accent};inline-size:var(--vera-demo-size,1em);outline-color:Highlight;background:var(--vera-demo-scrim,rgb(0 0 0/.4))}`],
    ['e.ts', 'x{border-color:var(--vera-border, color-mix(in srgb, currentColor 30%, transparent))}'],
    ['f.ts', 'x{border-color:var(--vera-border,color-mix(in srgb,currentColor 30%,#fff))}'],
  ];
  assert.deepEqual(breaches('demo', files, tokens), [
    `a.ts: var(--vera-accent,#7c3aed) is not the shared ${accent}`,
    'b.ts: --vera-brand is not a shared token nor demo\'s own',
    'b.ts: a raw color "red" outside a shared token',
    'c.ts: a raw color "#123456" outside a shared token',
    `f.ts: var(--vera-border,color-mix(in srgb,currentColor 30%,#fff)) is not the shared ${tokens.get('border')}`,
  ]);
});

test('every file and name in the exemptions exists', () => {
  const files = components.flatMap((name) => lookFiles(name).map(([file]) => file));
  assert.deepEqual([...DATA.keys()].filter((file) => !files.includes(file)), []);
  assert.deepEqual([...Object.keys(READS_OF), ...DRAWS_NOTHING].filter((name) => !components.includes(name)), []);
  assert.deepEqual([...DATA].filter(([, count]) => count === 0), [], 'a file with no raw color needs no entry');
});

test('CONTROL: a listed file is held to its count, and a listed token is the only one let through', () => {
  const data = new Map([['a.ts', 2]]);
  const count = (text, more = {}) => breaches('demo', [['a.ts', text]], tokens, { data, ...more }).length;
  assert.deepEqual([count('#000 #fff'), count('#000 #fff #ccc'), count('#000')], [0, 1, 1]);
  assert.deepEqual([count('#000 #fff var(--vera-other-size)', { readsOf: ['other-size'] }), count('#000 #fff var(--vera-other-size)')], [0, 1]);
});

for (const name of components)
  test(`${name}: its look reads the shared tokens with the shared defaults, and no raw color`, async (t) => {
    const files = lookFiles(name);
    assert.ok(files.length > 0, `${name}: no look sources read, so an empty breach list would mean nothing`);
    const found = breaches(name, files, tokens, { data: DATA, readsOf: READS_OF[name] });
    if (NOT_YET.includes(name)) {
      assert.notDeepEqual(found, [], `${name} is in NOT_YET but already on the tokens: take it off the list`);
      return t.skip(`not yet on the tokens (${found.length} to move)`);
    }
    assert.deepEqual(found, [], `${name}: move these onto packages/components-utils/src/tokens.ts`);
    const src = join(ROOT, 'packages/components', name, 'src');
    const folders = readdirSync(src).filter((entry) => existsSync(join(src, entry, 'surface.ts')));
    assert.ok(folders.length > 0, `${name}: no src/*/surface.ts`);
    if (JSON.parse(readFileSync(join(ROOT, 'packages/components', name, 'package.json'), 'utf8')).vera?.kind === 'attribute')
      assert.equal(readNames(files).length === 0, DRAWS_NOTHING.includes(name), `CONTROL: ${name}'s look reads a token, or is listed as drawing nothing`);
    /** A package with two tags has two surfaces over one look: together they name what it reads. Which tag reads which is not seen. */
    const declared = new Set();
    for (const folder of folders)
      /** The plain form's too: its sheet may have a line more. */
      for (const file of ['surface.ts', 'surface.plain.ts'].filter((each) => existsSync(join(src, folder, each)))) {
        const listed = Object.values(await import(pathToFileURL(join(src, folder, file)).href))[0].tokens;
        assert.equal(new Set(listed).size, listed.length, `${name}/${folder}/${file}: a token is listed twice`);
        for (const token of listed) declared.add(token);
      }
    assert.deepEqual([...declared].sort(), readNames(files), `${name}: its surfaces' tokens lists are not what its look reads`);
  });
