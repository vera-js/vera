/**
 * **`hidden` hides every part a component's sheet gives a display.** An author rule that sets `display` outranks the
 * engine's `[hidden]{display:none}` at any specificity, so a sheet that forgets it keeps a hidden element on the page.
 * Each such rule is either keyed on `SHOWN` (`@verajs/components-utils`), so it never matches a hidden element, or
 * followed in its sheet by a rule that hides that element again. This reads every component's sheets, bundled from
 * source, and names each rule that is neither; tests/browser/hidden-parts.test.js reads the computed display.
 *
 * A pseudo-element cannot carry `hidden`, and goes with its element. A node only the component makes, or one in a shadow
 * root, is listed below with where it is made: nobody else can hide it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { posix } from '../scripts/fs-path.mjs';
import { withoutComments, withoutCssComments } from './source-comments.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Rules on nodes no page can hide: the component, the end of the rule's selector, and where the node is made. */
const OWN = [
  ['avatar', '[data-vera-avatar-fallback]:not([data-vera-look="none"])', 'element.ts writes the initials'],
  ['calendar', '[data-vera-part="header"]', 'element.ts writes the header'],
  ['carousel', '[data-vera-part="page"]', 'element.ts writes a dot a page'],
  ['error-summary', 'ul>li>a', 'index.ts writes a link an error'],
  ['error-summary', 'ol>li>a', 'index.ts writes a link an error'],
  ['kbd', '[data-vera-part="key"][data-vera-kbd]:not([data-vera-look="none"],[data-vera-look="none"] *)', 'element.ts writes a key a name'],
  ['lightbox', '[data-vera-lightbox-slides]', 'element.ts writes the viewer; its sheet ends by hiding any [hidden] inside it'],
  ['lightbox', '[data-vera-lightbox-slides]>li', 'element.ts writes a slide a link'],
  ['lightbox', '[data-vera-lightbox-slides]>li>img', 'element.ts writes the picture'],
  ['rating', '[data-vera-rating-stars]', 'element.ts writes the stars'],
  ['scheduler', '[data-vera-part="weekdays"]', 'month.ts writes the row of day names'],
  ['signature-pad', '[data-vera-part="pad"]>svg', 'element.ts writes the drawing'],
  ['spinner', '[data-vera-part="arc"][data-vera-spinner]:not([data-vera-look="none"])', 'element.ts writes the arc'],
  ['toast', ':popover-open', 'shown and hidden as a popover by the element'],
  ...['trigger', 'value', 'pill', 'pill-icon', 'pill-remove', 'clear', 'menu', 'option', 'option-icon', 'option-label', 'group-label'].map((part) => ['select', `[part='${part}']`, 'in the shadow root, drawn by select/element.ts']),
];

/** Files that write `display:` and hold no sheet, with what it is. */
const NO_SHEET = {
  'select/src/fonts.ts': 'the inline style of a font preview, a node it makes',
  'tabs/src/diagnostics.ts': 'the words of a warning',
};

/** The index of the bracket that closes the one at `open`. */
const closeOf = (text, open) => {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`unbalanced: ${text}`);
};

/** `text` cut where `cuts(char)` holds outside quotes and brackets, empty pieces dropped. */
const split = (text, cuts) => {
  const out = [''];
  let depth = 0;
  let quote = null;
  for (const c of text) {
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && cuts(c)) {
      out.push('');
      continue;
    }
    out[out.length - 1] += c;
  }
  return out.map((piece) => piece.trim()).filter((piece) => piece !== '');
};

/** Every plain selector one stands for: each `:where()` and `:is()` list distributed, but for one inside `:not()` or `:has()`. */
const expand = (selector) => {
  const found = /:(?:where|is)\(/.exec(selector);
  if (found === null) return [selector];
  const open = found.index + found[0].length - 1;
  const close = closeOf(selector, open);
  return split(selector.slice(open + 1, close), (c) => c === ',').flatMap((one) => expand(selector.slice(0, found.index) + one + selector.slice(close + 1)));
};
const compounds = (selector) => split(selector, (c) => /[\s>+~]/.test(c));

/** What a compound asks for: its attribute selectors and its type, outside `:not()` and the other functions. */
const asks = (compound) => {
  let rest = compound;
  for (let found; (found = /:(?:not|has|nth-[a-z-]+|host|dir|lang)\(/.exec(rest)) !== null; ) rest = rest.slice(0, found.index) + rest.slice(closeOf(rest, found.index + found[0].length - 1) + 1);
  return new Set([...(rest.match(/\[[^\]]+\]/g) ?? []), ...(rest.match(/^[a-z][a-z0-9-]*/) ?? [])]);
};
/** Whether whatever matches `narrow` has `ask`: the same, or `[a]` where `narrow` has `[a="v"]`. */
const has = (narrow, ask) => narrow.has(ask) || (/^\[[\w-]+\]$/.test(ask) && [...narrow].some((one) => one.startsWith(ask.slice(0, -1)) && /^[~|^$*]?=/.test(one.slice(ask.length - 1))));
const within = (asked, narrow) => [...asked].every((ask) => has(narrow, ask));

/** A sheet's rules in order, at-rules opened and keyframes left out, each as its selectors and its display, if it sets one. */
const rulesOf = (css, out = []) => {
  for (let at = 0; ; ) {
    const open = css.indexOf('{', at);
    if (open === -1) return out;
    let depth = 1;
    let end = open + 1;
    for (; depth > 0; end++) {
      if (end >= css.length) throw new Error(`unclosed: ${css.slice(at, open)}`);
      if (css[end] === '{') depth++;
      else if (css[end] === '}') depth--;
    }
    const head = css.slice(css.lastIndexOf(';', open) >= at ? css.lastIndexOf(';', open) + 1 : at, open).trim();
    const body = css.slice(open + 1, end - 1);
    if (!head.startsWith('@')) out.push({ selectors: split(head, (c) => c === ',').flatMap(expand), display: /(?:^|;)\s*display\s*:\s*([^;!]+)/.exec(body)?.[1].trim() });
    else if (!/^@(?:-webkit-)?keyframes|^@property|^@font-face/.test(head)) rulesOf(body, out);
    at = end;
  }
};

/** The selectors of a sheet that show what `hidden` should hide, and how many rules were keyed or hidden again. */
const read = (css) => {
  const rules = rulesOf(withoutCssComments(css));
  const open = [];
  let covered = 0;
  const hides = rules.map(({ selectors, display }) =>
    display !== 'none'
      ? []
      : selectors.flatMap((selector) => {
          const all = compounds(selector);
          const last = asks(all.at(-1));
          return last.delete('[hidden]') ? [{ last, before: all.slice(0, -1).map(asks), host: all.at(-1).startsWith(':host') }] : [];
        })
  );
  rules.forEach(({ selectors, display }, i) => {
    if (display === undefined || display === 'none' || display === 'contents') return;
    for (const selector of selectors) {
      const all = compounds(selector);
      const last = all.at(-1);
      if (/::[a-z-]+(?:\([^)]*\))?$/.test(last)) continue;
      const mine = asks(last);
      const every = new Set(all.flatMap((one) => [...asks(one)]));
      const again = hides.slice(i + 1).flat().some((rule) => (last.startsWith(':host') ? rule.host : (rule.last.size > 0 || rule.before.length > 0) && !rule.host && within(rule.last, mine) && rule.before.every((one) => within(one, every))));
      if (/\[hidden/.test(last) || again) covered++;
      else open.push(selector);
    }
  });
  return { open, covered };
};

/** Whether a value is a sheet that gives something a display. */
const isSheet = (value) => typeof value === 'string' && value.includes('{') && /display\s*:/.test(value);

const bundle = (options) =>
  buildSync({ absWorkingDir: root, bundle: true, write: false, outdir: 'out', outbase: 'packages', format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' }, logLevel: 'silent', ...options }).outputFiles;
/** The sheets a bundled module exports. */
const exportedBy = async ({ text }) => [...new Set(Object.values(await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`)))].filter(isSheet);
const DISPLAY = /display\s*:/;
/** In its code, not its comments; parsed only when the text has it at all. */
const writesDisplay = (source, file) => DISPLAY.test(source) && DISPLAY.test(withoutComments(source, file));

/** Every sheet a component's source exports, as `{ component, css }`, and every file that writes `display:` and exports none. */
const sheets = [];
const unread = [];
{
  const files = globSync('packages/components/*/src/**/*.ts', { cwd: root })
    .map(posix)
    .filter((file) => !file.endsWith('.d.ts') && writesDisplay(readFileSync(`${root}/${file}`, 'utf8'), file))
    .sort();
  for (const [i, output] of bundle({ entryPoints: files }).entries()) {
    const found = await exportedBy(output);
    if (found.length === 0) unread.push(files[i].slice('packages/components/'.length));
    for (const css of found) sheets.push({ component: files[i].split('/')[2], css });
  }
}

const owned = (component, selector) => OWN.findIndex(([of, end]) => of === component && selector.endsWith(end));

test('every display a sheet gives lets hidden hide it, or is on a node only the component makes', () => {
  const used = new Set();
  const open = [];
  let covered = 0;
  for (const { component, css } of sheets) {
    const found = read(css);
    covered += found.covered;
    for (const selector of found.open) {
      const at = owned(component, selector);
      if (at === -1) open.push(`${component}: ${selector}`);
      else used.add(at);
    }
  }
  assert.deepEqual([...new Set(open)], [], 'key the rule on SHOWN, inside its own :where()');
  /** The list stays true: an entry whose rule is gone, or now lets hidden hide it, is named. */
  assert.deepEqual(OWN.filter((_, i) => !used.has(i)).map(([component, end]) => `${component}: ${end}`), []);
  /** The scan read them: exact, so a sheet it stopped seeing is seen. */
  assert.deepEqual([sheets.length, covered], [SHEETS, COVERED]);
});

test('every file that writes a display gives this test a sheet, or is listed with what it writes', () => {
  /** An unexported sheet would be read by nobody: kbd's was. Export it from its module; a bundle does not grow by that. */
  assert.deepEqual(unread, Object.keys(NO_SHEET).sort());
});

test('kbd\'s sheet, not exported, is seen to be missing', async () => {
  const file = `${root}/packages/components/kbd/src/element.ts`;
  const source = readFileSync(file, 'utf8');
  const contents = source.replace('export const LOOK', 'const LOOK');
  assert.notEqual(contents, source);
  const read = async (text) => (await exportedBy(bundle({ stdin: { contents: text, resolveDir: file.slice(0, file.lastIndexOf('/')), loader: 'ts' } })[0])).length;
  assert.deepEqual([writesDisplay(contents, file), await read(contents), await read(source)], [true, 0, 1]);
});

test('a rule that forgets hidden is named, and each way of minding it is not', () => {
  const open = (css) => read(css).open;
  assert.deepEqual(open(':where([data-x]:not([data-vera-look="none"])){display:flex}'), ['[data-x]:not([data-vera-look="none"])']);
  assert.deepEqual(open('@media print{:where([data-x]>:is(ul,ol)){color:red;display:grid}}'), ['[data-x]>ul', '[data-x]>ol']);
  assert.deepEqual(open('[data-x]{display:flex}[data-y][hidden]{display:none}'), ['[data-x]'], 'another element hidden');
  assert.deepEqual(open('[data-x][hidden]{display:none}[data-x]{display:flex}'), ['[data-x]'], 'hidden before, so the later display wins');
  assert.deepEqual(open('[data-x]:is(:not([hidden]),[hidden="until-found"]){display:flex}'), [], 'keyed');
  assert.deepEqual(open('[data-x="v"]{display:flex}[data-x][hidden]:not([hidden="until-found"]){display:none}'), [], 'hidden again');
  assert.deepEqual(open('[data-x]>li{display:flex}[data-x] [hidden]{display:none}'), [], 'hidden again from above');
  assert.deepEqual(open('[data-x]::before{display:block}'), [], 'a pseudo-element');
});

test('the shipped tabs sheet with its key taken out is named', () => {
  const { css } = sheets.find(({ component }) => component === 'tabs');
  const planted = css.replace(':is(:not([hidden]),[hidden="until-found"])', '');
  assert.notEqual(planted, css);
  assert.deepEqual(read(planted).open, ['[data-vera-tabs]:not([data-vera-look="none"]) > [data-vera-part="tablist"][data-vera-tabs]']);
});

/** Sheets read, and selectors in them that show something and let `hidden` hide it. */
const SHEETS = 69;
const COVERED = 223;
