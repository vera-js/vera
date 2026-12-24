/**
 * **An element's sheet as a CSS file**, for a `<link>`: `@vera-components/<name>/<name>.css`.
 *
 *   node scripts/component-css.mjs packages/components/<name>   → dist/<filename>.css
 *   … --print                                                   → the text, nothing written
 *
 * The package's `src/css.ts` names what goes in it, from the modules the element adopts its rules from: `layered`, in `@layer vera` as in a
 * document, and `unlayered`, its `!important` rules. `tests/component-structure.test.mjs` holds the file to what the element adopts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
import { ROOT } from './packages.mjs';

/** The sheet of the package at `dir`, a path from the repository's root. */
export const sheetOf = async (dir) => {
  const { outputFiles } = buildSync({
    absWorkingDir: ROOT, entryPoints: [`${ROOT}${dir}/src/css.ts`], bundle: true, write: false, format: 'esm', define: { __DEV__: 'false' }, logLevel: 'silent',
  });
  const { layered, unlayered = '' } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  if (typeof layered !== 'string' || layered === '') throw new Error(`${dir}/src/css.ts exports no \`layered\` text`);
  return `@layer vera{${layered}}${unlayered}`;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, flag] = process.argv.slice(2);
  if (!dir) throw new Error('usage: node scripts/component-css.mjs packages/components/<name> [--print]');
  const text = await sheetOf(dir);
  if (flag === '--print') process.stdout.write(`${text}\n`);
  else {
    const { filename } = JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
    /** It waits for no other step of the build, so it may be the first to write there. */
    mkdirSync(`${ROOT}${dir}/dist`, { recursive: true });
    writeFileSync(`${ROOT}${dir}/dist/${filename}.css`, `${text}\n`);
  }
}
