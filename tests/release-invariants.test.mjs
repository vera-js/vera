/**
 * The seven things `docs/RELEASING.md` says break publishing, checked on every run.
 *
 * Every one of them is a property of files on disk, and none was verified by anything. The gate
 * covers versions against tags (`scripts/tag-release.mjs --check`); it did not cover the trust
 * configuration those rest on.
 *
 * **The failure mode is what makes them worth a test.** None of these breaks a build, a type-check or
 * a suite. They break a *release* — and `RELEASING.md` warns in its own words that "a green Release
 * run does not mean it did", so the first sign of a broken invariant is a version that quietly never
 * appeared on the registry, discovered later by someone whose install did not resolve.
 *
 * Each test names the invariant it is holding, so a failure sends the reader to the paragraph that
 * explains why it matters rather than to this file.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { packageFiles } from '../scripts/packages.mjs';
import { packageDirs } from '../scripts/packages.mjs';
import { npmCommand } from '../scripts/npm.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');

const manifests = packageFiles('package.json')
  .map((file) => ({ file, json: JSON.parse(read(file)) }))
  .sort((a, b) => a.json.name.localeCompare(b.json.name));
const published = manifests.filter((m) => !m.json.private);

/**
 * *"`release.yml` must keep its name. The trusted-publisher binding on each published package names
 * `vera-js/vera` + `release.yml`."* Renaming or moving the file makes every publish fail until every
 * binding is recreated.
 */
test('the release workflow is still called release.yml, and can produce provenance', () => {
  const path = '.github/workflows/release.yml';
  assert.ok(existsSync(join(root, path)), `${path} is gone — every trusted-publisher binding names it`);
  const workflow = read(path);
  assert.match(
    workflow,
    /id-token:\s*write/,
    'the release workflow does not request `id-token: write`, so npm cannot attest provenance'
  );
});

/**
 * *"`repository.url` must stay `git+https://github.com/vera-js/vera.git` in every manifest. The
 * registry compares it against the provenance statement and rejects a mismatch with a 422."*
 */
test('every published manifest points at the repository provenance expects', () => {
  const REQUIRED = 'git+https://github.com/vera-js/vera.git';
  const wrong = published
    .map(({ file, json }) => {
      const url = typeof json.repository === 'string' ? json.repository : json.repository?.url;
      return url === REQUIRED ? null : `${json.name} (${file}): ${JSON.stringify(url)}`;
    })
    .filter(Boolean);
  assert.deepEqual(wrong, [], `repository.url must be ${REQUIRED}; the registry answers 422 otherwise:\n  ${wrong.join('\n  ')}`);

  /** And `directory`, which points provenance at the package inside the monorepo. */
  const misdirected = published
    .filter(({ json }) => typeof json.repository === 'object' && !String(json.repository.directory ?? '').startsWith('packages/'))
    .map(({ json }) => `${json.name}: ${JSON.stringify(json.repository.directory)}`);
  assert.deepEqual(misdirected, [], `repository.directory should name the package's folder:\n  ${misdirected.join('\n  ')}`);
});

/**
 * *"Never add an `NPM_TOKEN`. If publishing fails, the fix is in the trust configuration, not a
 * credential."* A token would work, which is exactly why this is worth a test: nothing would go
 * wrong at the moment it was added, and provenance would quietly stop being attested.
 */
test('no workflow reaches for an NPM_TOKEN', () => {
  const workflows = globSync('.github/workflows/*.yml', { cwd: root });
  /**
   * **The floor, on a security guard.** A glob that matches nothing yields no offenders, so a
   * renamed directory or a switch to `.yaml` would turn "no secret exists in the release path"
   * into an assertion about the empty set — green, permanently, having read no file. This repo
   * already carries the lesson in prose: *a glob that matched no files reports zero stranded
   * artifacts.*
   */
  assert.ok(workflows.length >= 2, `only ${workflows.length} workflow(s) found — the glob is broken, not the workflows`);
  /** Identity as well as quantity: a glob pointed at the wrong directory can still find two files. */
  assert.ok(workflows.some((file) => file.endsWith('release.yml')),
    `found ${workflows.length} workflow(s) but not release.yml — the glob is reading the wrong directory, ` +
      `and this rule is about the RELEASE path specifically`);
  const offenders = workflows.filter((file) => /NPM_TOKEN/.test(read(file)));
  assert.deepEqual(offenders, [], `these reference NPM_TOKEN, which the release design forbids: ${offenders.join(', ')}`);
});

/** *"`shared-types`, `shared-utils`, `components-utils` and `field-editor` are `private: true`"* and inlined. */
test('the four inlined packages are still private', () => {
  for (const name of ['@verajs/shared-types', '@verajs/shared-utils', '@verajs/components-utils', '@verajs/field-editor']) {
    const found = manifests.find((m) => m.json.name === name);
    assert.ok(found, `${name} is named in the release invariants and no longer exists`);
    assert.equal(found.json.private, true, `${name} must be private: true — it is inlined, never published`);
  }
});

/**
 * **…and no package's type declarations name them, published or not yet.** A `.d.ts` that kept
 * `import type { … } from '@verajs/shared-types'` would hand every TypeScript consumer an import nobody can install, so
 * `rollup-plugin-dts` inlines them into each package's declarations. Read from the built `dist` of every package but
 * those four, private ones included (a component not yet published ships the same declarations the day it is); every
 * package whose manifest names a `types` entry must have its declarations there, or the row read nothing for it.
 */
test('no package\'s .d.ts imports a private, inlined package', () => {
  const PRIVATE = /(["'])@verajs\/(?:shared-types|shared-utils|components-utils|field-editor)(?:\/[^"']*)?\1/;
  const offenders = [];
  let count = 0;
  const inlined = new Set(['@verajs/shared-types', '@verajs/shared-utils', '@verajs/components-utils', '@verajs/field-editor']);
  const declaring = manifests.filter(({ json }) => !inlined.has(json.name));
  for (const { file, json } of declaring) {
    const dir = file.slice(0, -'package.json'.length);
    const declarations = globSync(`${dir}dist/**/*.d.ts`, { cwd: root });
    if (JSON.stringify(json.exports ?? {}).includes('"types"') || json.types)
      assert.ok(declarations.length > 0, `CONTROL: ${json.name} names a types entry and has no built .d.ts (build first)`);
    for (const path of declarations) {
      count++;
      if (PRIVATE.test(readFileSync(join(root, path), 'utf8'))) offenders.push(path);
    }
  }
  assert.ok(declaring.some(({ json }) => json.name === '@vera-components/select'), 'CONTROL: select is read');
  assert.ok(count >= declaring.length, `CONTROL: read ${count} declaration files for ${declaring.length} packages`);
  assert.deepEqual(offenders, [], 'these name a private package a consumer cannot install');
});

/**
 * A scoped package defaults to a *restricted* publish. Getting this wrong does not fail the build;
 * it publishes something nobody can install without auth, or fails the publish outright.
 */
test('every published scoped package asks to be published publicly', () => {
  const wrong = published
    .filter(({ json }) => json.name.startsWith('@') && json.publishConfig?.access !== 'public')
    .map(({ json }) => `${json.name}: ${JSON.stringify(json.publishConfig?.access)}`);
  assert.deepEqual(wrong, [], `a scoped package needs publishConfig.access "public":\n  ${wrong.join('\n  ')}`);
});

/**
 * The published packages that cannot be released yet: each names a private package of this repository as a dependency
 * or a peer, and npm has no such package to install.
 */
const unreleasable = (all) => {
  const held = new Set(all.filter(({ json }) => json.private).map(({ json }) => json.name));
  return all
    .filter(({ json }) => !json.private && Object.keys({ ...json.dependencies, ...json.peerDependencies }).some((name) => held.has(name)))
    .map(({ json }) => json.name)
    .sort();
};

/**
 * Changesets drives the version bumps, so a published package it ignores never gets one. The only ones it ignores are
 * those that cannot be released: without that, every `changeset` command refuses the configuration, `publish` included,
 * and a version commit could release a package nobody can install. A row that has outlived its reason is red too.
 */
test('changesets covers every published package and publishes publicly', () => {
  const config = JSON.parse(read('.changeset/config.json'));
  assert.equal(config.access, 'public', 'changesets would publish restricted');
  const planted = [{ json: { name: 'held', private: true } }, { json: { name: 'by-dependency', dependencies: { held: '^0.1.0' } } }, { json: { name: 'by-peer', peerDependencies: { held: '^0.1.0' } } }, { json: { name: 'free', dependencies: { other: '^0.1.0' } } }];
  assert.deepEqual(unreleasable(planted), ['by-dependency', 'by-peer'], 'PLANT: a dependency and a peer on a private package are found, another is not');
  assert.deepEqual([...(config.ignore ?? [])].sort(), unreleasable(manifests), 'changesets ignores exactly the published packages that depend on a private one: any other never gets a version bump');
});

/** And the ordinary requirements a publish fails on, which are cheap to lose in a new package. */
test('every published package has what npm needs to publish it', () => {
  const problems = [];
  for (const { file, json } of published) {
    const dir = file.replace(/\/package\.json$/, '');
    if (!json.version) problems.push(`${json.name}: no version`);
    if (!json.license) problems.push(`${json.name}: no license`);
    if (!json.files?.length) problems.push(`${json.name}: no files array, so npm publishes by its own defaults`);
    if (!existsSync(join(root, dir, 'README.md'))) problems.push(`${json.name}: no README.md`);
  }
  assert.deepEqual(problems, [], `these would publish wrong or not at all:\n  ${problems.join('\n  ')}`);
});

/**
 * **`llms.txt` must not say a package is on npm before it is.**
 *
 * It listed `@verajs/store` among the packages "live" on npm. That package has never been
 * published — confirmed against the registry, and independently against the release tags, which is
 * the check used here because it needs no network. A reader following the file's own list runs
 * `npm i @verajs/store` and gets a 404, and `llms.txt` is the file most likely to be copied.
 *
 * A package with no `@verajs/<name>@*` tag has never been released — `scripts/tag-release.mjs`
 * tags on release and reports the untagged ones — so the tags are the local record of what exists
 * on the registry.
 */
/**
 * **The same claim lives in two files, and both are read before anyone installs anything** —
 * `llms.txt` because it is the most-copied, `README.md` because it is what npm and GitHub show. A
 * rule enforced in one of two homes is enforced in neither: the README's copy drifted while this
 * test watched the other one.
 */
const ON_NPM_CLAIMS = [
  ['llms.txt', /packages are on npm:([\s\S]*?)provenance attestation/],
  ['README.md', /Published to npm since[\s\S]*?—([\s\S]*?)are live/],
];

/**
 * The components' scope has its own sentence, because a first publish is made by hand and npm attests only what CI
 * publishes. A component is on npm when it carries a release tag AND is publishable here: a tag outlives a rename (the
 * hooks' old names, `@vera-hooks/listbox` and `@vera-hooks/light-dismiss`, were renamed to `@verajs/hooks` entries on
 * 2026-12-12: they carry tags and are no package here). Both files
 * say how many there are, and `llms.txt` names each one, so a component missing from the list is red as an extra one is.
 */
const COMPONENTS_CLAIMS = [
  ['llms.txt', />\s- The (\d+) components are on npm too[^:]*:([^.]*)\./],
  ['README.md', /The (\d+) components are on npm too/],
];

const onNpm = (released, publishable) => [...publishable].filter((name) => released.has(name)).sort();

test('llms.txt and README.md name exactly the published packages of the components scope', () => {
  const tags = execFileSync('git', ['tag', '--list', '@vera-components/*', '@vera-hooks/*'], { cwd: root, encoding: 'utf8' });
  const released = new Set([...tags.matchAll(/^(@[a-z-]+\/[a-z-]+)@/gm)].map((m) => m[1]));
  const publishable = new Set(manifests.map(({ json }) => json).filter((json) => json.private !== true && json.name.startsWith('@vera-components/')).map((json) => json.name));
  assert.ok(released.has('@vera-hooks/light-dismiss'), `CONTROL: the tags were read (found ${released.size})`);
  assert.ok(publishable.has('@vera-components/select'), `CONTROL: the manifests were read (found ${publishable.size})`);
  assert.deepEqual(onNpm(new Set(['tagged', 'renamed']), new Set(['tagged', 'untagged'])), ['tagged'], 'PLANT: a name with no tag and a name with no package are both refused');
  const there = onNpm(released, publishable);
  for (const [file, pattern] of COMPONENTS_CLAIMS) {
    const claim = pattern.exec(read(file));
    assert.ok(claim, `the components sentence in ${file} has changed shape`);
    assert.equal(Number(claim[1]), there.length, `${file} says how many components are on npm`);
    if (claim[2] === undefined) continue;
    const listed = [...claim[2].matchAll(/`([a-z-]+)`/g)].map((m) => `@vera-components/${m[1]}`);
    assert.deepEqual(listed.sort(), there, `${file} names the components that are on npm`);
  }
});

test('neither llms.txt nor README.md claims a package is on npm when it is not', () => {
  const tags = execFileSync('git', ['tag', '--list', '@verajs/*'], { cwd: root, encoding: 'utf8' });
  const released = new Set([...tags.matchAll(/@verajs\/([a-z-]+)@/g)].map((m) => m[1]));

  /**
   * **A tag is not enough, because tags outlive packages.** `@verajs/reactivity` was published,
   * renamed to `@verajs/store`, and unpublished — and its tag stayed, so a tags-only check read
   * the stale claim as true while a reader following it got a 404 from `npm i`. That is the exact
   * failure this test was written for, arriving by the one route it could not see. A name must
   * therefore ALSO still be a publishable package in this repository: renames and removals are
   * then caught offline, deterministically, by the tree itself.
   */
  const publishable = new Set(
    /** The short names of the publishable `@verajs/*` packages, read from each manifest's own name at any depth. */
    packageDirs()
      .map((dir) => JSON.parse(readFileSync(new URL(`../${dir}/package.json`, import.meta.url), 'utf8')))
      .filter((json) => json.private !== true && json.name.startsWith('@verajs/'))
      .map((json) => json.name.slice('@verajs/'.length))
  );
  assert.ok(publishable.size >= 5, `only ${publishable.size} publishable packages found — the scan is broken, not the docs`);

  for (const [file, pattern] of ON_NPM_CLAIMS) {
    const doc = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const claim = pattern.exec(doc);
    assert.ok(claim, `the "on npm" list in ${file} has changed shape`);

    /** Names inside that sentence, `@verajs/`-prefixed or bare. */
    const listed = [...claim[1].matchAll(/`@?(?:verajs\/)?([a-z-]+)`/g)].map((m) => m[1]);
    assert.ok(listed.length >= 5, `only found ${listed.length} package names in ${file}'s claim`);

    assert.deepEqual(
      listed.filter((name) => !released.has(name)),
      [],
      `${file} says these are on npm and they carry no release tag, so they have never been published`
    );
    assert.deepEqual(
      listed.filter((name) => !publishable.has(name)),
      [],
      `${file} says these are on npm, but they are not publishable packages in this repository any more — ` +
        `a rename or a removal leaves the tag behind, so the claim is stale and \`npm i\` gives a 404`
    );
  }
});

/**
 * npm adds a package's README and LICENSE by itself and never its CHANGELOG, so whoever updates finds what changed only
 * where `files` names it. The list read here is npm's own. A package has no CHANGELOG until its first versioned release,
 * so for one without the file the manifest's line is what is held.
 *
 * In the development suite only: the list is the same in both, and npm takes about 7 s to make it.
 */
test('every published package carries its CHANGELOG, by the list npm packs', { skip: process.env.VERA_DIST === 'production' && 'run once, in the development suite' }, () => {
  const [file, argv] = npmCommand('npm', ['pack', '--dry-run', '--json', '--ignore-scripts', '--workspaces']);
  const printed = JSON.parse(execFileSync(file, argv, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }));
  const packed = new Map(Object.values(printed).map((each) => [each.name, each.files.map((one) => one.path)]));
  const unnamed = published.filter(({ json }) => !json.files?.includes('CHANGELOG.md')).map(({ json }) => json.name);
  assert.deepEqual(unnamed, [], '`files` does not name CHANGELOG.md');
  const written = published.filter(({ file: manifest }) => existsSync(join(root, manifest, '../CHANGELOG.md')));
  assert.ok(written.length >= 90, `only ${written.length} packages with a CHANGELOG found: the scan is broken`);
  const left = written.filter(({ json }) => !packed.get(json.name)?.includes('CHANGELOG.md')).map(({ json }) => json.name);
  assert.deepEqual(left, [], 'npm would publish these without their CHANGELOG');
});

/**
 * **A date picker hears a chosen day by the calendar's `calendarday`**: with a calendar from before that event it writes nothing, and says
 * nothing. So its peer range admits none. The first version that has it is the one whose changelog names it, which the version commit writes;
 * RED UNTIL THAT COMMIT RAISES THE RANGE in packages/components/date-picker/package.json, by design, and never before it: npm would look
 * for a calendar that is not published.
 */
test("date-picker's peer range admits no calendar without `calendarday` (red until the version commit raises it)", () => {
  const firstWith = (changelog) => changelog.split(/^## (?=\d)/m).slice(1).filter((section) => section.includes('`calendarday`')).map((section) => /^[\d.]+/.exec(section)[0]).pop();
  const lowest = (range) => /^[\^~]?(\d+\.\d+\.\d+)$/.exec(range)?.[1];
  const admitsOnlyLater = (range, first) => {
    const [low, from] = [lowest(range), first].map((version) => version?.split('.').map(Number));
    if (!low || !from) return false;
    const at = low.findIndex((part, i) => part !== from[i]);
    return at === -1 || low[at] > from[at];
  };
  const planted = '# x\n\n## 0.2.10\n\n- more\n\n## 0.2.9\n\n- `calendarday` came\n\n## 0.2.1\n\n- less\n';
  assert.equal(firstWith(planted), '0.2.9', 'CONTROL');
  assert.deepEqual(['^0.2.0', '^0.2.9', '^0.2.10', '^0.3.0', '*'].map((range) => admitsOnlyLater(range, '0.2.9')), [false, true, true, true, false], 'CONTROL');
  const range = JSON.parse(read('packages/components/date-picker/package.json')).peerDependencies['@vera-components/calendar'];
  const first = firstWith(read('packages/components/calendar/CHANGELOG.md'));
  assert.ok(admitsOnlyLater(range, first), `the range is ${range}; the first calendar with calendarday is ${first ?? 'not released yet: the version commit writes it, and then the range is raised to it'}`);
});
