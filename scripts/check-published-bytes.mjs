/**
 * **A package whose built bytes changed since its last release has a changeset, or this is red.**
 *
 * The components inline `@verajs/components-utils` and `@verajs/field-editor`, and every package inlines
 * `@verajs/shared-utils`: one line changed there changes the bundle of each package that uses it, in no file of that
 * package. No diff shows it, no changeset is asked for, and the fix stays off npm while its commit says it is done.
 *
 * So for each public package whose version is on npm, this compares the production files this tree built with the ones in
 * the published tarball. A package whose version is not on npm yet is the release being made, and is not compared. The
 * development builds are not compared: they carry comments, so a reworded one would ask for a release. The server has one
 * build, comments and all, so there a reworded comment does ask for a changeset: its users get those bytes.
 *
 *   node scripts/check-published-bytes.mjs     # after a build; reads the public registry
 *
 * A registry or a tarball it cannot read is red, never a pass. `VERA_NPM_REGISTRY` names another registry.
 */
import { globSync, readFileSync } from 'node:fs';
import { ROOT, packageDirs } from './packages.mjs';
import { entry, readRecord } from './publisher-verdict.mjs';
import { builtFiles, bytesVerdict, differences, fetchTarball, filesOf, namedByChangesets, shippedBy } from './published-bytes.mjs';

const REGISTRY = (process.env.VERA_NPM_REGISTRY ?? 'https://registry.npmjs.org').replace(/\/$/, '');
/** Each is a record and a tarball; the registry takes this many at once without a refusal. */
const AT_ONCE = 8;

const packages = packageDirs()
  .map((dir) => ({ dir: ROOT + dir, manifest: JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8')) }))
  .filter(({ manifest }) => !manifest.private);
const named = namedByChangesets(globSync('.changeset/*.md', { cwd: ROOT }).map((file) => readFileSync(ROOT + file, 'utf8')));

const check = async ({ dir, manifest: { name, version, files } }) => {
  const record = await readRecord(name, { registry: REGISTRY });
  const up = record === null ? undefined : entry(record, version);
  if (up === undefined) return undefined;
  const published = filesOf(await fetchTarball(up.dist));
  const built = builtFiles(dir);
  if (built.size === 0 && [...published.keys()].some((path) => path.startsWith('dist/'))) return { verdict: 'red', why: `${name}: nothing is built here, so nothing was compared (npm run build)` };
  return bytesVerdict(name, version, differences(published, built, shippedBy(files)), named);
};

/**
 * The check, and the code to end with. The code is set and Node ends by itself, at once, since `fetch`'s
 * idle connections do not hold it: `process.exit()` right after a `fetch` can abort Node on Windows, in place of the code it
 * was given (nodejs/node#56645; `tests/exit-after-fetch.test.mjs`).
 */
const main = async () => {
  if (packages.length === 0) throw new Error('found no public package: the check would pass on nothing');
  const results = [];
  for (let i = 0; i < packages.length; i += AT_ONCE) results.push(...(await Promise.all(packages.slice(i, i + AT_ONCE).map(check))));
  const compared = results.filter((each) => each !== undefined);
  for (const { verdict, why } of compared) if (verdict !== 'same') console.log(`${verdict === 'red' ? '✗' : '…'} ${why}`);
  const red = compared.filter(({ verdict }) => verdict === 'red').length;
  console.log(`${packages.length} public packages: ${compared.length} compared with npm, ${packages.length - compared.length} with a version npm does not have yet, ${red} changed with no changeset.`);
  return red ? 1 : 0;
};

try {
  process.exitCode = await main();
} catch (error) {
  console.error(`✗ could not compare with npm: ${error?.message ?? error} (red: an unread registry is never a pass)`);
  process.exitCode = 1;
}
