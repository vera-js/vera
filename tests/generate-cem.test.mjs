/**
 * **`scripts/generate-cem.mjs` refuses what it must, and every component's committed manifest is current.** One shared
 * generator writes each component's `custom-elements.json`, or the `components.json` of one with no element, from its declared surfaces; these rows hold its refusals,
 * each on a fixture under `tests/fixtures/cem/` that declares one the way a package does: a package with no
 * surface, a surface with an empty description, and a committed manifest that disagrees with its surface. Each is
 * refused rather than skipped, because skipping is a manifest declared and never generated.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../scripts/generate-cem.mjs', import.meta.url));
const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** The generator over `args`, from the root, as the gate runs it. */
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8' });

test('every package that declares a manifest has a current one, and the walk found both kinds', () => {
  const result = run('--check');
  assert.equal(result.status, 0, result.stderr);
  /** The floor: the header names what was checked, so a walk that found nothing cannot pass in silence. */
  assert.match(result.stdout, /^manifests for: .*packages\/components\/badge.*packages\/components\/select/m);
  assert.match(result.stdout, /every manifest matches its declared surfaces/);
});

test('a package that declares customElements and exports no surface is refused, not skipped', () => {
  const result = run('tests/fixtures/cem/no-surface', '--check');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /tests\/fixtures\/cem\/no-surface declares customElements but exports no surface/);
});

test('a surface with an empty description is refused, naming its file', () => {
  const result = run('tests/fixtures/cem/empty-description', '--check');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /tests\/fixtures\/cem\/empty-description\/src\/surface\.ts: <vera-cem-fixture> has an empty description/);
});

test('a committed manifest that disagrees with its surface is refused, naming the package', () => {
  const result = run('tests/fixtures/cem/stale', '--check');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /out of date with the declared surfaces in: tests\/fixtures\/cem\/stale\./);
});

test('one with no element has its names in a shape of our own: what can be imported, and each surface as it is written', async () => {
  const { tableSurface } = await import('../packages/components/table/src/table/surface.ts');
  const names = JSON.parse(readFileSync(`${ROOT}packages/components/table/components.json`, 'utf8'));
  const { exports } = JSON.parse(readFileSync(`${ROOT}packages/components/table/package.json`, 'utf8'));
  assert.deepEqual(names, { schemaVersion: 1, package: '@vera-components/table', entries: Object.keys(exports), components: [{ name: 'data-vera-table', ...tableSurface }] });
  assert.ok(names.entries.includes('./resize') && names.components[0].functions.some(({ entry }) => entry === './resize'), 'CONTROL: one with an entry of its own');
});

test('one with no element is refused as the others are: an element\'s surface, an empty description, a file out of date', () => {
  const at = 'tests/fixtures/cem/attribute';
  for (const [name, message] of [
    ['element', /attribute-element declares vera\.surface but exports no surface/],
    ['empty', /attribute-empty\/src\/surface\.ts: data-vera-fixture has an empty description/],
    ['stale', /out of date with the declared surfaces in: tests\/fixtures\/cem\/attribute-stale\./],
  ]) {
    const result = run(`${at}-${name}`, '--check');
    assert.notEqual(result.status, 0, name);
    assert.match(result.stderr, message);
  }
});

test('one surface exported under two names, or re-exported by another surface.ts, is one module', () => {
  /** The fixture's committed manifest declares ONE module; a generator that counted names would write two and refuse. */
  const result = run('tests/fixtures/cem/twice', '--check');
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Warning/, 'the fixture loads as a module, as every package does');
});
