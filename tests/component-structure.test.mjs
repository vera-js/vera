/**
 * **A component with no look (`./structure`) and its look as a file (`./<name>.css`) are the component, taken apart.** Read from every package
 * that has them: the sheet module and its `.structure` twin export the same names; the twin's rules are the full ones' end; each rule it leaves out is
 * one that `data-vera-look="none"` turns off; and the built files say what the source does. What the two compute and do in the engines is in
 * `tests/browser/component-structure.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { sheetOf } from '../scripts/component-css.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';
import { blocksOf } from './css-rules.mjs';

const manifestOf = (dir) => JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
const dirs = packageDirs().filter((dir) => dir.startsWith('packages/components/') && manifestOf(dir).exports?.['./structure']);
const GUARD = 'data-vera-look';

const load = async (file) => {
  const { outputFiles } = buildSync({ absWorkingDir: ROOT, entryPoints: [file], bundle: true, write: false, format: 'esm', define: { __DEV__: 'false' }, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};
/** Each package's sheet module beside its twin. */
const pairs = await Promise.all(dirs.flatMap((dir) => globSync(`${dir}/src/**/*.structure.ts`, { cwd: ROOT }).map(posix).filter((twin) => /^export const RULES\b/m.test(readFileSync(`${ROOT}${twin}`, 'utf8'))).map(async (twin) => {
  const full = twin.replace(/\.structure\.ts$/, '.ts');
  return { dir, twin, full, works: await load(twin), all: await load(full) };
})));
/** A rule and what it is under, as one string, so two sheets' can be compared. */
const rulesOf = (css) => blocksOf(css).filter(({ head }) => !head.startsWith('@')).map(({ head, body, under }) => `${under.join(' ')} ${head}{${body}}`);

test('the packages were found, and each has one pair of sheets', () => {
  assert.deepEqual(dirs.map((dir) => dir.split('/').at(-1)).sort(), ['button', 'calendar', 'carousel', 'checkbox', 'color-picker', 'combobox', 'command-palette', 'date-picker', 'dialog', 'field', 'file-input', 'gradient-editor', 'image-cropper', 'inline-edit', 'input', 'kanban', 'lightbox', 'listbox', 'menu', 'menubar', 'notification-center', 'otp-input', 'progress', 'radio-group', 'rating', 'repeater', 'signature-pad', 'sortable-list', 'split-view', 'switch', 'tabs', 'tag-input', 'time-picker', 'toast', 'toc', 'toolbar', 'tour', 'transfer-list']);
  assert.deepEqual(pairs.map(({ dir }) => dir).sort(), [...dirs].sort());
});

/** What the sheet has more is what the page's own form is made of: `sheet.plain.ts` alone takes it, and never the element, which would find nothing in the twin. */
test('the twin exports what the element takes from the sheet, under a key of its own', () => {
  let taken = 0;
  for (const { dir, twin, full, works, all } of pairs) {
    const others = globSync(`${dir}/src/**/*.ts`, { cwd: ROOT }).map(posix).filter((file) => file !== full && !file.endsWith('/sheet.plain.ts')).map((file) => readFileSync(ROOT + file, 'utf8')).flatMap((text) => [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*'[^']*\/(?:sheet|styles)\.js'/g)].flatMap(([, names]) => names.split(',').map((name) => name.trim().split(' ')[0])));
    assert.deepEqual(Object.keys(all).filter((name) => others.includes(name) && !Object.hasOwn(works, name)), [], twin);
    taken += others.length;
    assert.notEqual(works.SHEET, all.SHEET, `${twin}: with one key, the first of the two on a page would be both`);
  }
  assert.ok(taken >= pairs.length, `CONTROL: ${taken} names taken from ${pairs.length} sheets`);
});

test('the rules left out are the look and nothing else, and those kept stand last', () => {
  let left = 0;
  for (const { twin, works, all } of pairs) {
    assert.ok(all.RULES.length > works.RULES.length && all.RULES.endsWith(works.RULES), `${twin}: the full rules end with these`);
    assert.ok(!works.RULES.includes(GUARD), `${twin}: no rule of the look`);
    const out = rulesOf(all.RULES.slice(0, all.RULES.length - works.RULES.length));
    assert.deepEqual(out.filter((rule) => !rule.includes(GUARD)), [], `${twin}: a rule the component works by was left out`);
    left += out.length;
  }
  /** Exact, so that a rule it stops seeing is seen. */
  assert.equal(left, 578);
});

test('the built files: no look in the structure, and the file is the sheet', { skip: !existsSync(`${ROOT}packages/core/dist`) && 'nothing is built' }, async () => {
  for (const { dir, works } of pairs) {
    const { exports } = manifestOf(dir);
    const [full, structure] = ['.', './structure'].map((entry) => readFileSync(`${ROOT}${dir}/${exports[entry].default}`, 'utf8'));
    /** In a selector: button and switch carry the attribute itself from the host to the control, with no look too. */
    assert.ok(full.includes(`[${GUARD}`), `CONTROL: ${dir} has its look`);
    assert.ok(!structure.includes(`[${GUARD}`), `${dir}: the look is in ./structure`);
    assert.ok(structure.includes(works.SHEET), `${dir}: its own sheet`);
    assert.equal(readFileSync(`${ROOT}${dir}/${exports[`./${dir.split('/').at(-1)}.css`]}`, 'utf8'), `${await sheetOf(dir)}\n`);
  }
});
