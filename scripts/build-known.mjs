/**
 * **What `vera-check` knows of our packages**: `packages/check/dist/known.json`. A page that loads a bundle from a CDN has no
 * `node_modules` to look in, so this says what each built bundle still imports, which the page's import map has to carry, and
 * what options each call takes, from the package's `schema.json`.
 *
 * A build output, so it always holds the versions and names it is released with. The build of `packages/check` runs this after
 * every other package's; what it refuses (two packages with one file name, a bundle that loads a second file, a package not built, none found) fails that build.
 */
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sourceReader } from '../packages/check/dist/source.js';
import { posix } from './fs-path.mjs';
import { ROOT, packageDirs } from './packages.mjs';

/** Components that import core's `html` for a part only some of them show, so an empty one is not what is seen: input, for its stepper. */
const DRAWS_IN_PART = new Set(['@vera-components/input']);
const OUT = `${ROOT}packages/check/dist/known.json`;

/** `Known` of packages/check/src/known.ts: every bundle a browser loads, both builds, and every call with a schema. Public packages only. */
export const known = async (directories = packageDirs(), root = ROOT) => {
  const read = await sourceReader();
  if (!read) throw new Error('@babel/parser is not installed: npm install');
  const packages = {};
  const from = new Map();
  for (const directory of directories) {
    const { name, version, private: hidden, exports } = JSON.parse(readFileSync(`${root}${directory}/package.json`, 'utf8'));
    const files = globSync(['dist/*.min.js', 'dist/development/*.js'], { cwd: root + directory }).map(posix).sort();
    const schema = existsSync(`${root}${directory}/schema.json`) ? JSON.parse(readFileSync(`${root}${directory}/schema.json`, 'utf8')) : undefined;
    const isLoaded = JSON.stringify(exports ?? '').includes('.min.js');
    if (hidden || !(isLoaded || schema)) continue;
    if (isLoaded && files.length === 0) throw new Error(`${directory} is not built (npm run build).`);
    packages[name] = { version, files: {} };
    for (const file of files) {
      const own = basename(file);
      if (from.has(own)) throw new Error(`${own} is in ${from.get(own)} and in ${name}: a page's address could not say which.`);
      from.set(own, name);
      const { imports } = read(readFileSync(`${root}${directory}/${file}`, 'utf8'), own);
      const second = own.endsWith('.min.js') && imports.find((each) => /^\.{0,2}\//.test(each.from));
      if (second) throw new Error(`${own} loads a second file, ${second.from}: a page that copies the one would lack the other, and vera-check would not say so.`);
      const isMain = [exports?.['.']?.default, exports?.['.']?.development].includes(`./${file}`);
      if (isMain && name.startsWith('@vera-components/') && !DRAWS_IN_PART.has(name) && imports.some((each) => each.from === '@verajs/core' && each.names.some(({ imported }) => imported === 'html')))
        (packages[name].draws ??= { tag: `vera-${name.split('/')[1]}`, files: [] }).files.push(own);
      if (isLoaded) packages[name].files[own] = [...new Set(imports.filter((each) => !each.dynamic && !/^\.{0,2}\//.test(each.from)).map((each) => each.from))].sort();
    }
    /** One that is a method of what another returns (`on`) is not called by an imported name, and one a wired module may add keys to (`open`) has no full list. */
    if (schema) packages[name].calls = Object.fromEntries(schema.calls.filter((each) => !each.on && !each.open).map(({ call, argument, keys }) => [call, { argument, options: keys.map((key) => key.name) }]));
  }
  if (Object.keys(packages).length === 0) throw new Error('no built package was found');
  return packages;
};
/** One line a package, so a version commit's diff is one line for each. */
export const textOf = (packages) => `{\n${Object.keys(packages).sort().map((name) => `  ${JSON.stringify(name)}: ${JSON.stringify(packages[name])}`).join(',\n')}\n}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const packages = await known();
  writeFileSync(OUT, textOf(packages));
  console.log(`packages/check/dist/known.json written (${Object.keys(packages).length} packages)`);
}
