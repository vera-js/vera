/**
 * **Text on the system's highlight is out of forcing.** In forced colors Chromium paints a plate of Canvas behind text, and `HighlightText` is a
 * color for text on `Highlight`: on the plate it can be the plate's own color, and a chosen item is a black bar (Chrome 159, emulated). A plate is not in
 * a computed style, so the sheets are read: every rule that writes `HighlightText` as its text also writes `forced-color-adjust: none`, or is listed
 * here with what it takes that from.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { posix } from '../scripts/fs-path.mjs';
import { ROOT } from '../scripts/packages.mjs';
import { blocksOf } from './css-rules.mjs';
import { withoutCssComments } from './source-comments.mjs';

/** By sheet, the end of the selector: what is out of forcing by a rule for the same element at rest, or by its parent, since the property is inherited. */
const TAKES = {
  'command-palette': [' :where(kbd)'],
  menu: [':focus :where(kbd,vera-kbd,[data-vera-keys])'],
  suggestion: ['="option-label"])'],
  switch: [':checked)'],
};

const SHEETS = 15;
const RULES = 20;

const WRITES = /(?:^|;)\s*color\s*:\s*HighlightText\b/i;
const OUT = /(?:^|;)\s*forced-color-adjust\s*:\s*none\b/i;
/** The rules of a sheet that write the color, each with whether it is out of forcing itself. */
const read = (css) => blocksOf(withoutCssComments(css)).filter(({ body }) => WRITES.test(body)).map(({ head, body, under }) => ({ head, out: OUT.test(body), under }));

/** Every text of rules a source file exports, by the component it is of. */
const sheets = new Map();
const files = globSync('packages/components/*/src/**/*.ts', { cwd: ROOT }).map(posix).filter((file) => !file.endsWith('.d.ts') && /export const \w*(?:LOOK|RULES|STYLES)\b/.test(readFileSync(`${ROOT}${file}`, 'utf8')));
assert.ok(files.length > 0, 'the scan is broken, not the sheets');
const built = buildSync({ absWorkingDir: ROOT, entryPoints: files, bundle: true, write: false, outdir: 'out', outbase: 'packages', format: 'esm', platform: 'node', conditions: ['development'], define: { __DEV__: 'true' }, logLevel: 'silent' }).outputFiles;
for (const [i, { text }] of built.entries()) {
  const module = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
  for (const css of Object.values(module)) if (typeof css === 'string' && css.includes('HighlightText')) sheets.set(css, files[i].split('/')[2]);
}
for (const file of globSync('packages/patterns/**/*.css', { cwd: ROOT }).map(posix).filter((file) => !/node_modules|\/dist\//.test(file))) {
  const css = readFileSync(`${ROOT}${file}`, 'utf8');
  if (css.includes('HighlightText')) sheets.set(css, file);
}

test('every rule that writes HighlightText is out of forcing, or is listed with what it takes that from', () => {
  const used = new Set();
  const open = [];
  let rules = 0;
  for (const [css, name] of sheets)
    for (const { head, out } of read(css)) {
      rules++;
      if (out) continue;
      const by = Object.entries(TAKES).flatMap(([of, ends]) => (of === name || of === 'suggestion' ? ends.map((end) => [of, end]) : [])).find(([, end]) => head.endsWith(end));
      if (by === undefined) open.push(`${name}: ${head}`);
      else used.add(by.join());
    }
  assert.deepEqual(open, [], 'write forced-color-adjust:none in the rule');
  assert.deepEqual(Object.entries(TAKES).flatMap(([of, ends]) => ends.map((end) => [of, end].join())).filter((each) => !used.has(each)), [], 'listed, and in no sheet');
  /** Exact, so that a sheet it stops reading is seen. */
  assert.deepEqual([sheets.size, rules], [SHEETS, RULES]);
});

test('CONTROL: the rule as it was is found, and mended it is not; a system color on something else is not asked for', () => {
  assert.deepEqual(read('@layer vera{@media (forced-colors:active){:where(a):focus{background:Highlight;color:HighlightText}}}').map(({ out }) => out), [false]);
  assert.deepEqual(read('@media (forced-colors:active){a{forced-color-adjust:none;color:HighlightText}b{border-color:HighlightText}}').map(({ out }) => out), [true]);
});
