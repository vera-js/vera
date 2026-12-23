/**
 * **Every package a release will publish can publish from CI**, or this is red, before the version commit is pushed.
 *
 * The release workflow publishes, through npm's Trusted Publishing (an OIDC token from GitHub Actions, no npm token),
 * each package whose version is not on the registry yet. npm accepts that token only for a package with a Trusted
 * Publisher configured, and it refuses the rest (`ENEEDAUTH`) after the packages before it have already published. One
 * release did exactly that on 2026-11-22: `@verajs/lite`'s only version had been published by hand, CI's token was
 * refused, and the packages after it were never attempted. A fresh install then held core 0.5.0 beside a renderer whose
 * peer range wanted core 0.4, and a CDN pin pointed at a renderer that did not exist.
 *
 * So for each public package whose version is not on the registry, this reads the registry's record of its latest
 * version, and is red when:
 *
 *   - it was published by anyone other than the trusted publisher (`_npmUser.trustedPublisher` absent), because then
 *     nothing shows that npm will take CI's token for it, unless the package has an entry in
 *     `scripts/confirmed-publishers.json`: the line `npm trust list <name>` printed for its binding, read by a person
 *     with the owner's second factor, since the registry cannot show it (a first version is always published by hand,
 *     so every package's second release needs one); or
 *   - the package was never published at all (a first publish is made by hand, by rule, before a release includes it).
 *
 * And for the list itself: an entry is red once its package's latest version came from the trusted publisher (CI has
 * shown the binding; the entry must go), and an entry that names no public package of this repository is red.
 *
 * A registry it cannot read is red too, never a pass: "could not check" must not read as "checked". Each read is tried
 * three times first (`readRecord`), so one dropped request does not turn the gate or CI red.
 *
 * What it cannot see: npm binds a package's Trusted Publisher to the publishing workflow BY FILE NAME
 * (`.github/workflows/release.yml`). Renaming that file breaks every publish while each verdict here still reads ok.
 *
 *   node scripts/check-publishers.mjs                  # every public package of the working tree
 *   node scripts/check-publishers.mjs --first-by-hand  # the gate's: a package npm has never seen is owed, not red (`verdict`)
 *   node scripts/check-publishers.mjs --remove-published   # takes out each entry CI's own publish has made stale; run it after a release
 *   node scripts/check-publishers.mjs --read <name>@<version>   # one published version's publisher (exit 1 if not trusted)
 *
 * `VERA_NPM_REGISTRY` names another registry (the offline row of `tests/check-publishers.test.mjs` uses it).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { sep } from 'node:path';
import { packageDirs } from './packages.mjs';
import { CONFIRMED_LIST, entry, listFaults, readRecord, stale, verdict } from './publisher-verdict.mjs';

const REGISTRY = (process.env.VERA_NPM_REGISTRY ?? 'https://registry.npmjs.org').replace(/\/$/, '');

/** The registry's record of a package, `null` for one it does not know; throws when three reads in a row fail. */
const record = (name) => readRecord(name, { registry: REGISTRY });

const read = process.argv.indexOf('--read');
const firstByHand = process.argv.includes('--first-by-hand');
/**
 * The check, and the code to end with. The code is set and Node ends by itself, at once, since `fetch`'s
 * idle connections do not hold it: `process.exit()` right after a `fetch` can abort Node on Windows, in place of the code it
 * was given (nodejs/node#56645; `tests/exit-after-fetch.test.mjs`).
 */
const main = async () => {
  if (read !== -1) {
    const spec = process.argv[read + 1] ?? '';
    const at = spec.lastIndexOf('@');
    const name = spec.slice(0, at);
    const version = spec.slice(at + 1);
    if (at <= 0 || version === '') throw new Error(`--read takes <name>@<version>, got ${JSON.stringify(spec)}`);
    const found = await record(name);
    const published = found ? entry(found, version) : undefined;
    const user = published?._npmUser;
    if (!published) throw new Error(`${spec} is not on the registry`);
    console.log(`${spec}: published by ${user?.name ?? 'an unknown user'}${user?.trustedPublisher ? ' (the trusted publisher)' : ''}`);
    return user?.trustedPublisher ? 0 : 1;
  }

  if (process.argv.includes('--remove-published')) {
    const list = JSON.parse(readFileSync(CONFIRMED_LIST, 'utf8'));
    const gone = await stale(list.bindings, record);
    for (const name of gone) delete list.bindings[name];
    if (gone.length) writeFileSync(CONFIRMED_LIST, `${JSON.stringify(list, null, 2)}\n`);
    for (const name of gone) console.log(`removed ${name}: its latest version came from the trusted publisher`);
    console.log(`${gone.length} removed, ${Object.keys(list.bindings).length} left in ${CONFIRMED_LIST}.`);
    return 0;
  }

  const packages = [];
  for (const dir of packageDirs(process.cwd() + sep)) {
    const manifest = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
    if (!manifest.private) packages.push({ name: manifest.name, version: manifest.version });
  }
  if (packages.length === 0) throw new Error('found no public package: the check would pass on nothing');
  const confirmed = JSON.parse(readFileSync(CONFIRMED_LIST, 'utf8')).bindings ?? {};
  const results = await Promise.all(
    packages.map(async ({ name, version }) => verdict(name, version, await record(name), Object.hasOwn(confirmed, name) ? confirmed[name] : undefined, { firstByHand }))
  );
  results.push(...listFaults(confirmed, new Set(packages.map((each) => each.name))));
  const red = results.filter((result) => result.verdict === 'red');
  for (const result of results) if (result.verdict !== 'skip') console.log(`${{ ok: '✓', owed: '…', red: '✗' }[result.verdict]} ${result.why}`);
  const releasing = results.filter((result) => result.verdict !== 'skip').length;
  const owed = results.filter((result) => result.verdict === 'owed').length;
  console.log(`${packages.length} public packages read; ${releasing} to publish, ${owed ? `${owed} of them by hand first, ` : ''}${red.length} that cannot publish from CI.`);
  return red.length ? 1 : 0;
};

try {
  process.exitCode = await main();
} catch (error) {
  console.error(`✗ could not check the publishers: ${error?.message ?? error} (red: an unread registry is never a pass)`);
  process.exitCode = 1;
}
