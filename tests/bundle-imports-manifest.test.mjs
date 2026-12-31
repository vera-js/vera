/**
 * **Every bundle imports exactly the `@verajs` packages its own manifest declares** (2026-11-17, when lite became
 * its own package). Development builds keep workspace dependencies EXTERNAL (CLAUDE.md), so an import a package does not
 * declare makes every user install a package nobody told them about — or breaks the install. Derived from each
 * `package.json`, no hand list: a package's development and production bundles together import exactly its declared
 * `dependencies` and `peerDependencies` among `@verajs/*` (its own name aside: a sub-entry importing its main entry), and
 * its production bundles import nothing it does not declare. `@verajs/lite` declares none, so it is held to none.
 * Imports are read by a module parser (es-module-lexer), never by text: the bundles' doc comments quote example imports.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { init, parse } from 'es-module-lexer';
import { packageDirs } from '../scripts/packages.mjs';

const ROOT = fileURLToPath(new URL('../packages/', import.meta.url));
await init;

/** Packages whose bundles import what their manifests do not declare, each with its reason. Empty: every manifest declares its imports (directives' were added 2026-11-18). */
const KNOWN_UNDECLARED = {};
/**
 * Packages that declare a peer no bundle of theirs imports, because the page brings it and wires them into it: motion goes
 * into the page's own directives kernel. The peer says which kernel it works with, and is optional, since the starters and
 * the server entries need none. It is still another package's code, so a bundle that carries it is held to `INLINES`.
 */
const WIRED_BY_THE_PAGE = { motion: ['@verajs/directives'] };
/** What a component's `./kit` file imports: its package names them as peers, optional where no bundle does. */
const kitImports = (dir, manifest) => (manifest.exports?.['./kit'] === undefined ? [] : veraImports(join(ROOT, dir, manifest.exports['./kit'])).filter((n) => n !== manifest.name));
/**
 * A bundle that takes `html` from core draws, and what it draws is on the page only with a renderer, which the page wires: so its package names
 * the renderer as a peer, and not as an optional one, though no bundle of it imports it.
 */
const RENDERER = '@verajs/renderer';
const draws = (file) => {
  const text = readFileSync(file, 'utf8');
  return parse(text)[0].some((i) => i.n === '@verajs/core' && /[{,]\s*html\b/.test(text.slice(i.ss, i.s)));
};

const bundles = (dir, pattern) => (existsSync(dir) ? readdirSync(dir).filter((f) => pattern.test(f)).map((f) => join(dir, f)) : []);
/** The `@verajs` packages a bundle imports (static and dynamic), by package name. */
const veraImports = (file) =>
  parse(readFileSync(file, 'utf8'))[0].map((i) => i.n).filter((n) => /^@(?:verajs|vera-components)\//.test(n ?? '')).map((n) => n.split('/').slice(0, 2).join('/'));

const packages = packageDirs().map((path) => path.slice('packages/'.length)).map((dir) => {
  const manifest = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'));
  const dev = bundles(join(ROOT, dir, 'dist/development'), /\.js$/);
  const prod = bundles(join(ROOT, dir, 'dist'), /\.min\.js$/);
  const declared = new Set([...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.peerDependencies ?? {})].filter((n) => /^@(?:verajs|vera-components)\//.test(n)));
  const optional = Object.entries(manifest.peerDependenciesMeta ?? {}).filter(([, meta]) => meta.optional === true).map(([n]) => n);
  const own = (files) => new Set(files.flatMap(veraImports).filter((n) => n !== manifest.name));
  return { dir, name: manifest.name, kit: kitImports(dir, manifest), declared, optional, dev, prod, devImports: own(dev), prodImports: own(prod), draws: prod.some(draws) };
}).filter((p) => p.dev.length + p.prod.length > 0);

test('a package that draws names the renderer as a peer that is not optional (CONTROL: some draw, most components do not)', () => {
  const drawing = packages.filter((p) => p.draws);
  assert.ok(drawing.length >= 5 && drawing.some((p) => p.dir === 'components/avatar'), `CONTROL: ${drawing.map((p) => p.dir)}`);
  assert.ok(!packages.find((p) => p.dir === 'components/dialog').draws, 'CONTROL: a dialog draws nothing');
  assert.deepEqual(drawing.filter((p) => !p.declared.has(RENDERER) || p.optional.includes(RENDERER)).map((p) => p.name), []);
});

test('the floor: built bundles found for the packages that build them, lite among them, none empty', () => {
  assert.ok(packages.length >= 10, `only ${packages.length} packages have built bundles — run the build first`);
  assert.ok(packages.some((p) => p.name === '@verajs/lite' && p.dev.length && p.prod.length), '@verajs/lite has both bundles');
  for (const p of packages) for (const file of [...p.dev, ...p.prod]) assert.ok(readFileSync(file).length > 0, `${file} is empty`);
});

for (const name of ['@verajs/lite', '@verajs/static'])
  test(`${name} imports no @verajs package, in any build — it is installed alone`, () => {
    const tier = packages.find((p) => p.name === name);
    assert.ok(tier?.dev.length && tier.prod.length, `CONTROL: ${name} has both bundles`);
    assert.deepEqual([...tier.devImports, ...tier.prodImports], []);
  });

for (const p of packages)
  test(`${p.name}: its bundles import exactly what its manifest declares`, () => {
    const imported = new Set([...p.devImports, ...p.prodImports]);
    const known = new Set(KNOWN_UNDECLARED[p.dir] ?? []);
    const undeclared = [...imported].filter((n) => !p.declared.has(n));
    assert.deepEqual(undeclared.filter((n) => !known.has(n)).sort(), [], `${p.name} imports what it does not declare`);
    assert.deepEqual([...known].filter((n) => !undeclared.includes(n)).sort(), [], `${p.name}'s allowance names imports that are now declared or gone: remove them from KNOWN_UNDECLARED`);
    const byKit = p.kit.filter((n) => !imported.has(n));
    assert.deepEqual(byKit.filter((n) => !p.optional.includes(n)), [], `${p.name}: its kit file alone imports what is no optional peer`);
    const wired = [...(WIRED_BY_THE_PAGE[p.dir] ?? []), ...byKit];
    assert.deepEqual([...p.declared].filter((n) => !imported.has(n) && !wired.includes(n) && !(p.draws && n === RENDERER)).sort(), [], `${p.name} declares what no bundle imports`);
    assert.deepEqual(wired.filter((n) => imported.has(n) || !p.optional.includes(n)), [], `${p.name}: WIRED_BY_THE_PAGE names a package that is no optional peer, or that a bundle imports: remove it`);
    assert.deepEqual([...p.prodImports].filter((n) => !p.declared.has(n) && !known.has(n)).sort(), [], `${p.name}'s production bundles import what it does not declare`);
  });

/**
 * **What selectable leaves out of its file, and what it takes in.** light-dismiss is imported, a file that combobox and
 * mention-input load too. typeahead is small and keeps nothing between callers, so it is built in, and a page with a
 * select alone loads no file for it. Its own package's name is not asked by the rows above, so both are here.
 */
test('@verajs/hooks/selectable imports core and light-dismiss alone, with typeahead built in', () => {
  for (const file of ['dist/development/vera-hooks-selectable.js', 'dist/vera-hooks-selectable.min.js']) {
    const path = join(ROOT, 'hooks', file);
    assert.deepEqual([...new Set(parse(readFileSync(path, 'utf8'))[0].map((i) => i.n))].sort(), ['@verajs/core', '@verajs/hooks/light-dismiss'], file);
    const { sources } = JSON.parse(readFileSync(`${path}.map`, 'utf8'));
    assert.ok(sources.some((source) => source.endsWith('/typeahead/typeahead.ts')), `${file} holds typeahead's source`);
    assert.ok(!sources.some((source) => source.includes('/light-dismiss/')), `${file} holds none of light-dismiss's`);
  }
});

/**
 * **…and carries no other package's SOURCE either.** A package whose build keeps nothing external (`@verajs/lite`) would
 * INLINE an undeclared import rather than leave a specifier, so the specifier rows above cannot see it; its source maps
 * can. Every source a bundle was built from is its own package's, the private shared ones' (`shared-utils`,
 * `shared-types`: inlined everywhere by design; `components-utils`: in a component), or a dependency's — declared, or a declared dependency's own, since a
 * production build inlines what its dependencies import (core inlines `@verajs/inserts`).
 */
const manifestDeps = (dir) => {
  const path = join(ROOT, dir, 'package.json');
  if (!existsSync(path)) return [];
  const m = JSON.parse(readFileSync(path, 'utf8'));
  return [...Object.keys(m.dependencies ?? {}), ...Object.keys(m.peerDependencies ?? {})].filter((n) => n.startsWith('@verajs/')).map((n) => n.slice('@verajs/'.length));
};
/** The two that inline field-editor, which is private as the shared ones are. */
const EDITORS = ['components/code-editor', 'components/markdown-editor'];
/** A package's own directory, the shared ones, and its dependencies' directories, transitively. */
const allowedFor = (p) => {
  const allowed = new Set([p.dir, 'shared-utils', 'shared-types', ...(p.dir.startsWith('components/') || p.dir === 'field-editor' ? ['components-utils'] : []), ...(EDITORS.includes(p.dir) ? ['field-editor'] : [])]);
  const wired = (WIRED_BY_THE_PAGE[p.dir] ?? []).map((n) => n.slice('@verajs/'.length));
  const queue = [...manifestDeps(p.dir).filter((n) => !wired.includes(n)), ...(KNOWN_UNDECLARED[p.dir] ?? []).map((n) => n.slice('@verajs/'.length))];
  while (queue.length) {
    const dir = queue.shift();
    if (allowed.has(dir)) continue;
    allowed.add(dir);
    queue.push(...manifestDeps(dir));
  }
  return allowed;
};
/**
 * **Three bundles inline another package's source by design**, named here with what each may carry, by bundle file (both
 * builds): a package, or one file of it. `vera-motion-starter` and `vera-motion-starter-lite` are the reveal page in one file, the directives kernel
 * built in beside the motion host, so a page loads it alone (`packages/motion/src/starter-entry.ts`, `starter-lite-entry.ts`). Declaring `@verajs/directives` instead would keep
 * the kernel external in the development build, which would then be two files. `vera-motion-stagger` carries one file, the
 * platform's own getters and methods called on a node (`own-reads.ts`): it holds no state and no kernel, so a page runs no
 * second one by it. Any other file of directives in it fails, every other motion bundle is held to the rule above, and an
 * allowance no bundle uses fails, so it cannot outlive its use.
 */
const INLINES = { 'vera-motion-starter': 'directives', 'vera-motion-starter-lite': 'directives', 'vera-motion-stagger': 'directives/src/own-reads.ts' };
/** Split on either separator: `join` writes `\` on Windows, where splitting on `/` alone returned the whole path, so no
 *  allowance matched and the starter's kernel read as another package's source there (green on macOS and Linux). */
const bundleName = (file) => file.split(/[\\/]/).pop().replace(/(?:\.min)?\.js$/, '');
test('a bundle is named from its file on either separator', () => {
  assert.equal(bundleName('packages/motion/dist/vera-motion-starter.min.js'), 'vera-motion-starter');
  assert.equal(bundleName('C:\\vera\\packages\\motion\\dist\\development\\vera-motion-starter.js'), 'vera-motion-starter');
});
for (const p of packages)
  test(`${p.name}: its bundles carry only its own, the shared packages' and its dependencies' source`, () => {
    const allowed = allowedFor(p);
    const foreign = new Set();
    const used = new Set();
    for (const file of [...p.dev, ...p.prod].filter((f) => existsSync(`${f}.map`)))
      for (const source of JSON.parse(readFileSync(`${file}.map`, 'utf8')).sources) {
        /** `../src/x.ts` is the package's own; `../../<dir>/src/x.ts` another package's. */
        const dir = /^(?:\.\.\/)+([a-z-]+)\/src\//.exec(source)?.[1];
        if (dir === undefined || source.startsWith('../src/') || allowed.has(dir)) continue;
        const inlined = INLINES[bundleName(file)];
        if (inlined === dir || inlined === source.replace(/^(?:\.\.\/)+/, '')) used.add(bundleName(file));
        else foreign.add(`${dir} (${source})`);
      }
    assert.deepEqual([...foreign], [], `${p.name}'s bundles were built from another package's source`);
    const mine = Object.keys(INLINES).filter((name) => [...p.dev, ...p.prod].some((f) => bundleName(f) === name));
    assert.deepEqual(mine.filter((name) => !used.has(name)), [], `${p.name}: an INLINES allowance no bundle uses: remove it`);
  });
