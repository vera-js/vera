/**
 * **The lockfile's entry for every workspace package says what that package's manifest says** (2026-11-18): name,
 * version, and its dependencies and peer dependencies (with their meta). `npx changeset version` bumps each
 * `package.json` and not the lockfile, so after every release the workspace entries fell behind (eleven of them, core at
 * 0.3.1 against 0.4.1) — harmless to `npm ci` today, but a lockfile that disagrees with the manifests is a record nobody
 * can trust. The release loop regenerates it (`npm install --package-lock-only`, docs/RELEASING.md); this holds it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packageDirs } from '../scripts/packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const FIELDS = ['name', 'version', 'dependencies', 'peerDependencies', 'peerDependenciesMeta'];
const workspaces = packageDirs();

test('the floor: the workspace packages are read', () => {
  assert.ok(workspaces.length >= 15, `only ${workspaces.length} workspace packages found`);
});

test('an optional peer that is no workspace is a dev dependency of the root: npm installs an optional peer for nobody, and the types and rows that use it need it', () => {
  const { devDependencies } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const manifests = workspaces.map((dir) => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')));
  const ours = new Set(manifests.map(({ name }) => name));
  const peers = manifests.flatMap(({ name, peerDependenciesMeta = {} }) =>
    Object.keys(peerDependenciesMeta)
      .filter((peer) => peerDependenciesMeta[peer].optional && !ours.has(peer))
      .map((peer) => [name, peer]),
  );
  assert.ok(peers.length >= 4, `only ${peers.length} optional peers found`);
  for (const [name, peer] of peers) assert.ok(devDependencies[peer], `${name}'s optional peer ${peer} is not in the root's devDependencies`);
});

for (const dir of workspaces)
  test(`${dir}: the lockfile's entry matches its manifest, and it is linked`, () => {
    const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
    const entry = lock.packages[dir];
    assert.ok(entry, `package-lock.json has no entry for ${dir}: run npm install --package-lock-only`);
    for (const field of FIELDS)
      assert.deepEqual(entry[field], manifest[field], `${dir}: the lockfile's ${field} is not the manifest's — run npm install --package-lock-only`);
    assert.deepEqual(lock.packages[`node_modules/${manifest.name}`], { resolved: dir, link: true }, `${manifest.name} is not linked to ${dir} in the lockfile`);
  });
