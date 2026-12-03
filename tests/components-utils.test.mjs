/**
 * **components-utils holds what components and hooks share and the framework never uses.** Kept apart so a helper
 * changed for one component rebuilds components only. Four things keep it and shared-utils in step, each read from the
 * sources and manifests of every package:
 *
 * 1. It may import shared-utils; shared-utils and the framework never import it.
 * 2. No name is exported by both, so nothing is written twice.
 * 3. Every component lists its source as a build input, and so does a hook that imports it. Without it, an incremental
 *    build keeps an old helper.
 * 4. No framework package lists it. With it, a component's helper would rebuild the framework again, quietly.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';
import { withoutComments } from './source-comments.mjs';

const NAME = '@verajs/components-utils';
const DIR = 'packages/components-utils';
const read = (file) => readFileSync(ROOT + file, 'utf8');
const sources = (dir) => globSync(`${dir}/src/**/*.{ts,js}`, { cwd: ROOT }).map((file) => withoutComments(read(file)));
const isComponent = (dir) => dir.startsWith('packages/components/');
/** field-editor is the editors' own, inlined into them as components-utils is, so it is held as a hook is: it lists what it imports. */
const isHook = (dir) => dir.startsWith('packages/hooks/') || dir === 'packages/field-editor';

const packages = packageDirs().map((dir) => ({
  dir,
  imports: sources(dir).some((text) => text.includes(NAME)),
  steps: Object.entries(JSON.parse(read(`${dir}/package.json`)).wireit ?? {}).filter(([, step]) => step.command?.startsWith('rollup')).map(([name, step]) => [name, step.files ?? []]),
}));

/** What is wrong with one package, by rules 1, 3 and 4. */
const problems = ({ dir, imports, steps }) => {
  if (dir === DIR) return [];
  const listing = steps.filter(([, files]) => files.some((file) => file.includes('components-utils/src'))).map(([name]) => name);
  if (!isComponent(dir) && !isHook(dir)) return [...(imports ? [`${dir} imports ${NAME}`] : []), ...listing.map((step) => `${dir} ${step} lists it`)];
  if (!isComponent(dir) && !imports) return [];
  return steps.filter(([name]) => !listing.includes(name)).map(([name]) => `${dir} ${name} does not list it`);
};

test('the framework neither imports components-utils nor rebuilds for it, and every component does', () => {
  assert.ok(packages.filter(({ dir, steps }) => isComponent(dir) && steps.length === 3).length >= 15, 'CONTROL: the components and their three build steps are read');
  assert.ok(packages.filter(({ dir, imports }) => isComponent(dir) && imports).length >= 10, 'CONTROL: their imports are read');
  assert.ok(packages.some(({ dir }) => dir === 'packages/shared-utils'), 'CONTROL: shared-utils is read');
  assert.deepEqual(packages.flatMap(problems), []);
});

test('CONTROL: each of those rules can fail', () => {
  const listed = [['build:production', ['../../components-utils/src/**/*{.js,.ts}']]];
  const unlisted = [['build:production', ['src/**/*{.js,.ts}']]];
  const count = (dir, imports, steps) => problems({ dir, imports, steps }).length;
  assert.deepEqual(
    [count('packages/shared-utils', true, unlisted), count('packages/core', false, listed), count('packages/components/menu', false, unlisted), count('packages/hooks/anchor', true, unlisted), count('packages/field-editor', true, unlisted)],
    [1, 1, 1, 1, 1],
  );
  assert.deepEqual([count('packages/core', false, unlisted), count('packages/components/menu', true, listed), count('packages/hooks/anchor', false, unlisted)], [0, 0, 0]);
});

/**
 * The names a package's sources export, re-exports by name included. Every file is read, so `export * from` needs no
 * following; a default export and a destructured one are not seen.
 */
const exported = (dir) =>
  new Set(
    sources(dir).flatMap((text) => [
      ...[...text.matchAll(/^export (?:declare )?(?:async )?(?:const|let|function\*?|type|interface|class)\s+(\w+)/gm)].map((match) => match[1]),
      ...[...text.matchAll(/^export (?:type )?\{([^}]*)\}/gm)].flatMap((match) => match[1].split(',').map((item) => item.trim().split(/\s+as\s+/).at(-1)).filter(Boolean)),
    ]),
  );

test('no name is exported by both components-utils and shared-utils', () => {
  const ours = exported(DIR);
  const shared = exported('packages/shared-utils');
  assert.ok(ours.has('adoptOwnSheet') && shared.has('diagnostic'), 'CONTROL: both are read');
  assert.deepEqual([...ours].filter((name) => shared.has(name)), []);
});

test('components-utils imports shared-utils and nothing else', () => {
  const specifiers = sources(DIR).flatMap((text) => [...text.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map((match) => match[1]));
  assert.ok(specifiers.includes('./own-sheet.js'), 'CONTROL: its own imports are read');
  assert.deepEqual(specifiers.filter((specifier) => !specifier.startsWith('./') && specifier !== '@verajs/shared-utils'), []);
});
