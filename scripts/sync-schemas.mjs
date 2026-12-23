/**
 * **Each package's options as data**: `packages/<name>/schema.json`, written from the tables in its `src/options.ts`
 * (or `options.ts`, for a package that ships every file under `src`).
 *
 * An agent, an editor or a checker reads what a call takes without running it. The tables are the ones development's
 * unknown-option warnings read, and `OptionTable` (shared-types) holds them to the option types, so the file says what
 * the compiler says. `required` and `kind` describe what to write; most options are not checked when they are passed.
 *
 *   node scripts/sync-schemas.mjs           # write
 *   node scripts/sync-schemas.mjs --check   # fail if one is stale, missing, or left behind
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { packageFiles } from './packages.mjs';

const SOURCES = ['src/options.ts', 'options.ts'];
/** Imported from source: Node strips the types, and a table module imports types only. */
export const schemaOf = async (directory) => {
  const file = `${directory}/${SOURCES.find((source) => existsSync(new URL(`../${directory}/${source}`, import.meta.url)))}`;
  const tables = Object.entries(await import(new URL(`../${file}`, import.meta.url).href));
  const stray = tables.find(([, table]) => typeof table?.call !== 'string' || typeof table.keys !== 'object');
  if (stray) throw new Error(`${file} exports ${stray[0]}, which is not an option table.`);
  const calls = tables
    .map(([, { keys, ...call }]) => ({ ...call, keys: Object.entries(keys).map(([name, key]) => ({ name, ...key })) }))
    .sort((a, b) => (a.call < b.call ? -1 : 1));
  if (calls.length === 0) throw new Error(`${file} has no table.`);
  const { name } = JSON.parse(readFileSync(new URL(`../${directory}/package.json`, import.meta.url), 'utf8'));
  return { package: name, calls };
};

const directoriesWith = (file) => packageFiles(file).map((path) => path.slice(0, -file.length - 1));
export const withTables = () => SOURCES.flatMap(directoriesWith).sort();

/** What is wrong with the committed files, one line each; `read` is given so a test can plant a stale one. */
export const problemsIn = async (read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined)) => {
  const problems = [];
  const directories = withTables();
  if (directories.length === 0) problems.push('no package has an options.ts: nothing was checked');
  for (const directory of directories) {
    const current = read(new URL(`../${directory}/schema.json`, import.meta.url));
    if (current === undefined) problems.push(`${directory}/schema.json is missing`);
    else if (current !== textOf(await schemaOf(directory))) problems.push(`${directory}/schema.json is stale`);
  }
  for (const directory of directoriesWith('schema.json'))
    if (!directories.includes(directory)) problems.push(`${directory}/schema.json has no options.ts behind it`);
  return problems;
};
export const textOf = (schema) => `${JSON.stringify(schema, null, 2)}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--check')) {
    const problems = await problemsIn();
    if (problems.length) {
      console.error(`${problems.join('\n')}\nRun: node scripts/sync-schemas.mjs`);
      process.exit(1);
    }
    console.log(`schema.json is current (${withTables().length} package(s))`);
  } else
    for (const directory of withTables()) {
      const schema = await schemaOf(directory);
      writeFileSync(new URL(`../${directory}/schema.json`, import.meta.url), textOf(schema));
      console.log(`${directory}/schema.json written (${schema.calls.length} calls)`);
    }
}
