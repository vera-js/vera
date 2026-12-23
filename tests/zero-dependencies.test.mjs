/**
 * The zero-dependency claim, counted rather than recited.
 *
 * `docs/features/zero-dependencies.md` is a public claim, and `CLAUDE.md` says every claim there
 * must stay measured and reproducible. It said **"all seven published packages"** and named seven —
 * written before `reactivity` and `styles` were split out of core in 0.2.0, by which point there
 * were eleven. The headline held (every one of the eleven really does declare zero third-party
 * dependencies); what had gone stale was the count, the list, and the verification command printed
 * beside it, which named the same seven. Running it confirmed the claim about a subset while reading
 * as though it covered everything.
 *
 * So this enumerates. A package added to the repo is covered the day it exists, and the number in the
 * document is checked against the number on disk.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { packageFiles } from '../scripts/packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const everyPackage = packageFiles('package.json').map((file) => JSON.parse(readFileSync(join(root, file), 'utf8')));
const packages = everyPackage
  .filter((manifest) => !manifest.private)
  .sort((a, b) => a.name.localeCompare(b.name));

/**
 * **First-party is a package this repository publishes, by its exact name.** A scope prefix would pass a typo, and a name
 * anyone else could hold in one of our scopes; a package here that is still private would pass too, and an install of the
 * package that names it would fail.
 *
 * One case may name a private one: a package changesets ignores, which no release takes until what it names is published
 * (`tests/release-invariants.test.mjs` holds that list to exactly those).
 */
const PUBLIC_NAMES = new Set(packages.map((manifest) => manifest.name));
const OUR_NAMES = new Set(everyPackage.map((manifest) => manifest.name));
const HELD = new Set(JSON.parse(readFileSync(join(root, '.changeset/config.json'), 'utf8')).ignore ?? []);
const thirdParty = (names, ours = PUBLIC_NAMES) => names.filter((name) => !ours.has(String(name)));

test('a dependency counts as ours only by the exact name of a package published here', () => {
  const unpublished = everyPackage.filter((manifest) => manifest.private).map((manifest) => manifest.name);
  assert.ok(unpublished.includes('@verajs/shared-utils'), 'CONTROL: a private package of this repository to plant');
  assert.deepEqual(thirdParty(['@verajs/renderer', '@verajs/core']), [], 'CONTROL: two of ours pass');
  const planted = ['lit-html', '@verajs/hook', '@verajs/someone-elses', ...unpublished];
  assert.deepEqual(thirdParty(planted), planted, 'a third party, a typo, an unknown name in our scope, and a package not published');
  assert.deepEqual(thirdParty(planted, OUR_NAMES), planted.slice(0, 3), 'a held package may name our private ones, and still no third party, typo or unknown name');
});

/** The packages that name a third party, each with whose: exactly these, and the document names each. */
const WRAPS = {
  '@vera-components/code-editor': /^@(?:codemirror|lezer)\//,
  '@vera-components/markdown-editor': /^@(?:codemirror|lezer)\//,
  '@vera-components/rich-text-editor': /^prosemirror-/,
};

test('every published package declares zero third-party dependencies, but for the editors that name theirs as peers', () => {
  assert.ok(packages.length >= 7, `only found ${packages.length} published packages`);
  const offenders = [];
  for (const manifest of packages) {
    /**
     * **Every field npm installs from, not the two obvious ones.**
     *
     * `dependencies` and `peerDependencies` were checked; `optionalDependencies` and
     * `bundledDependencies` were not, and a one-line manifest edit could add either while this test
     * went on reporting zero. `bundledDependencies` is the sharpest of the four — npm packs those
     * **inside the tarball**, so a consumer receives the dependency whether they resolve it or not,
     * which is the most direct contradiction of the claim this file defends.
     *
     * `devDependencies` stays out, and the document says so: they never reach a consumer.
     *
     * `bundleDependencies` is npm's other accepted spelling of the same field, and an array rather
     * than an object — `Object.keys` reads both shapes, since the keys of an array are its indices
     * and the *values* are the names. Hence the flatten below.
     */
    const declared = [
      ...Object.entries(manifest.dependencies ?? {}).map(([name]) => name),
      ...Object.entries(manifest.peerDependencies ?? {}).map(([name]) => name),
      ...Object.entries(manifest.optionalDependencies ?? {}).map(([name]) => name),
      ...(Array.isArray(manifest.bundledDependencies) ? manifest.bundledDependencies : Object.keys(manifest.bundledDependencies ?? {})),
      ...(Array.isArray(manifest.bundleDependencies) ? manifest.bundleDependencies : Object.keys(manifest.bundleDependencies ?? {})),
    ];
    const third = thirdParty(declared, HELD.has(manifest.name) ? OUR_NAMES : PUBLIC_NAMES);
    const wrapped = Object.hasOwn(WRAPS, manifest.name) ? WRAPS[manifest.name] : null;
    if (wrapped !== null) {
      assert.ok(third.length > 0, `${manifest.name} names no third party now: take it off WRAPS, and off the document`);
      const peers = Object.keys(manifest.peerDependencies ?? {});
      third.splice(0, third.length, ...third.filter((name) => !wrapped.test(name) || !peers.includes(name)));
    }
    if (third.length) offenders.push(`${manifest.name}: ${[...new Set(third)].join(', ')}`);
  }
  assert.deepEqual(offenders, [], `these published packages depend on third-party code:\n  ${offenders.join('\n  ')}`);
});

test('the document names every published package, and counts them right', () => {
  const doc = readFileSync(new URL('../docs/features/zero-dependencies.md', import.meta.url), 'utf8');

  /** The framework's by name; the components by their number, which would bury the page as a list. */
  const framework = packages.filter((manifest) => manifest.name.startsWith('@verajs/'));
  const components = packages.filter((manifest) => manifest.name.startsWith('@vera-components/'));
  assert.equal(framework.length + components.length, packages.length, 'CONTROL: every published package is in one of the two scopes');
  const missing = framework
    .map((manifest) => manifest.name.replace('@verajs/', ''))
    .filter((short) => !doc.includes(`\`${short}\``));
  assert.deepEqual(missing, [], `published packages the document does not name: ${missing.join(', ')}`);

  /** The written-out number, so "eleven" cannot drift from eleven. */
  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const claimed = /All (\w+) `@verajs\/` packages/.exec(doc);
  assert.ok(claimed, 'the document no longer states how many published packages there are');
  assert.equal(
    claimed[1],
    WORDS[framework.length],
    `the document says "${claimed[1]}" published packages and there are ${framework.length}`
  );
  const [, all, none] = /Of the (\d+) `@vera-components\/` packages, (\d+) declare none/.exec(doc) ?? [];
  const wrapping = Object.keys(WRAPS);
  assert.deepEqual([all, none], [String(components.length), String(components.length - wrapping.length)], 'the numbers of components in the document');
  for (const name of wrapping) assert.ok(doc.includes(`\`${name}\``), `the document names ${name}`);
});

/**
 * **What a consumer installs carries its license text.** Every published manifest says `MIT`, and MIT's one condition is
 * that the notice travels with the code — npm packs a package's own `LICENSE`, never the repository root's. `lite` and
 * `static` reached their first release without one (2026-11-19); every other published package had it.
 */
test('every published package ships the LICENSE its manifest names', () => {
  const dirs = packageFiles('package.json')
    .filter((file) => !JSON.parse(readFileSync(join(root, file), 'utf8')).private)
    .map((file) => file.replace(/\/package\.json$/, ''));
  assert.ok(dirs.length >= 7, `the scan is broken, not the list: it found ${dirs.length} published packages`);
  assert.equal(dirs.length, packages.length, 'CONTROL: the same published packages as the rows above');
  const reference = readFileSync(join(root, 'LICENSE'), 'utf8');
  const missing = dirs.filter((dir) => {
    try {
      return readFileSync(join(root, dir, 'LICENSE'), 'utf8') !== reference;
    } catch {
      return true;
    }
  });
  assert.deepEqual(missing, [], 'a published package without the repository\'s LICENSE (or with a different one)');
});
