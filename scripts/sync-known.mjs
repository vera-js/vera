/**
 * **What each built bundle still imports**: `packages/check/known.json`, read from the builds. A page that loads a bundle from
 * a CDN has no `node_modules` to look in, so `vera-check` asks this which other names the page's import map has to carry.
 *
 * Run after a build, and again on a version commit, since a bundle is known by its package's version.
 *
 *   node scripts/sync-known.mjs           # write
 *   node scripts/sync-known.mjs --check   # fail if it is stale
 */
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sourceReader } from '../packages/check/dist/source.js';
import { ROOT, packageDirs } from './packages.mjs';

const OUT = `${ROOT}packages/check/known.json`;

/** `{ [package]: { version, files: { [name]: imports } } }`: every bundle a browser loads, both builds, public packages only. */
export const known = async (directories = packageDirs(), root = ROOT) => {
  const read = await sourceReader();
  if (!read) throw new Error('@babel/parser is not installed: npm install');
  const packages = {};
  const from = new Map();
  for (const directory of directories) {
    const { name, version, private: hidden, exports } = JSON.parse(readFileSync(`${root}${directory}/package.json`, 'utf8'));
    const files = globSync(['dist/*.min.js', 'dist/development/*.js'], { cwd: root + directory }).map((file) => file.replaceAll('\\', '/')).sort();
    if (hidden || !JSON.stringify(exports ?? '').includes('.min.js')) continue;
    if (files.length === 0) throw new Error(`${directory} is not built (npm run build).`);
    packages[name] = { version, files: {} };
    for (const file of files) {
      const own = basename(file);
      if (from.has(own)) throw new Error(`${own} is in ${from.get(own)} and in ${name}: a page's address could not say which.`);
      from.set(own, name);
      const { imports } = read(readFileSync(`${root}${directory}/${file}`, 'utf8'), own);
      packages[name].files[own] = [...new Set(imports.filter((each) => !each.dynamic && !/^\.{0,2}\//.test(each.from)).map((each) => each.from))].sort();
    }
  }
  if (Object.keys(packages).length === 0) throw new Error('no built package was found');
  return packages;
};
/** One line a package, so a version commit's diff is one line for each. */
export const textOf = (packages) => `{\n${Object.keys(packages).sort().map((name) => `  ${JSON.stringify(name)}: ${JSON.stringify(packages[name])}`).join(',\n')}\n}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const packages = await known();
  const count = Object.keys(packages).length;
  if (!process.argv.includes('--check')) {
    writeFileSync(OUT, textOf(packages));
    console.log(`packages/check/known.json written (${count} packages)`);
  } else if (existsSync(OUT) && readFileSync(OUT, 'utf8') === textOf(packages)) console.log(`packages/check/known.json is current (${count} packages)`);
  else {
    console.error('packages/check/known.json is stale. Run: npm run build && node scripts/sync-known.mjs');
    process.exitCode = 1;
  }
}
