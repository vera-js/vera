/**
 * The rules and steps of `scripts/first-publish.mjs`, apart from its top level so `tests/first-publish.test.mjs` can hold
 * them to a fake registry and a fake npm, with no network and nothing published.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { builtDigest, readGate } from './gate-record.mjs';
import { packageDirs } from './packages.mjs';
import { CONFIRMED_LIST, confirmedFault, entry } from './publisher-verdict.mjs';

/** The oldest npm whose `npm trust github` takes `--allow-publish` (npm's documentation, read 2026-12-23). */
const NPM_FROM = [11, 15];
const REPOSITORY = 'vera-js/vera';
const WORKFLOW = 'release.yml';

const git = (root, ...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** Every public package of the tree: `{ name, version, dir, needs, open, provenance }`, `needs` its dependencies and peers by name. */
export const publicPackages = (root) =>
  packageDirs(join(root, '/')).flatMap((dir) => {
    const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
    if (manifest.private) return [];
    const needs = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies, ...manifest.optionalDependencies });
    return [{ name: manifest.name, version: manifest.version, dir, needs, open: manifest.publishConfig?.access === 'public', provenance: manifest.publishConfig?.provenance === true }];
  });

/** Every package name of the tree, the private ones too: a dependency on one of these is ours to have published. */
const allNames = (root) => new Set(packageDirs(join(root, '/')).map((dir) => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).name));

/**
 * **Why the checkout may not publish**, one line each; empty when it may. The commit that makes a package public is gated
 * and NOT pushed before its first publish: pushed first, it starts a release that tries the new name from CI, which npm
 * refuses. So this asks for `origin/main` as an ancestor, fetched now, not for HEAD to be on it.
 */
export const checkoutFaults = (root, { fetch = () => git(root, 'fetch', '--quiet', 'origin', 'main') } = {}) => {
  const faults = [];
  /** The confirmed list is this script's own writing: a run that stopped halfway leaves it changed. */
  const changed = git(root, 'status', '--porcelain').split('\n').filter((line) => line !== '' && line.slice(3) !== CONFIRMED_LIST);
  if (changed.length) faults.push(`the tree has changes: ${changed.map((line) => line.slice(3)).join(', ')}`);
  try {
    fetch();
  } catch (error) {
    faults.push(`origin/main could not be fetched (${String(error.stderr || error.message).trim().split('\n')[0]}): whether HEAD is behind it is not known`);
  }
  try {
    git(root, 'merge-base', '--is-ancestor', 'origin/main', 'HEAD');
  } catch {
    faults.push('origin/main has commits HEAD does not: rebase, and gate again');
  }
  const head = git(root, 'rev-parse', 'HEAD').trim();
  const gate = readGate(root);
  if (gate === null) faults.push('no green gate is recorded in this checkout: run node scripts/gate.mjs on this commit');
  else if (gate.commit !== head) faults.push(`the last green gate here was on ${gate.commit.slice(0, 9)}, and HEAD is ${head.slice(0, 9)}`);
  else
    for (const { name, dir } of publicPackages(root))
      /** Null on both sides is a package that builds nothing (a config, shipped as its source): the commit holds its bytes. */
      if (builtDigest(join(root, dir)) !== gate.built[dir]) faults.push(`${name}: its dist/ is not the one the gate passed`);
  return faults;
};

/** Why this npm cannot do it, or undefined. */
export const npmFault = (version) => {
  const [major, minor] = version.trim().split('.').map(Number);
  if (major > NPM_FROM[0] || (major === NPM_FROM[0] && minor >= NPM_FROM[1])) return undefined;
  return `npm ${version.trim()} is older than ${NPM_FROM.join('.')}, which npm trust --allow-publish needs`;
};

/** The version npm itself lists for a new package while it works on the real one (seen 2026-12-23). */
const PLACEHOLDER = '0.0.0-stage';

const sentFile = (root) => join(git(root, 'rev-parse', '--absolute-git-dir').trim(), 'vera-first-publish-sent.json');
/** What this checkout's runs have sent and npm has taken, each name with its version. */
export const sentBefore = (root) => (existsSync(sentFile(root)) ? JSON.parse(readFileSync(sentFile(root), 'utf8')) : {});

/**
 * **What is left to do, in the order to do it**, read from the manifests and the registry alone, so a run that stopped is
 * taken up where it stopped. A package is listed when npm has never seen it (`publish`), or when its version is up by hand
 * and its binding is not confirmed (`bind`). Everything a listed package needs from this repository is before it in the
 * list, or already up at this tree's version; anything else is a fault, as is a cycle.
 *
 * `read(name)` answers the registry's record or null; `confirmed` is the confirmed list's bindings; `sent` is what earlier
 * runs sent (`sentBefore`). One npm took and does not list yet is `wait`: a later run binds it.
 */
export const planOf = async (root, { read, confirmed, sent = {} }) => {
  const packages = publicPackages(root);
  const byName = new Map(packages.map((each) => [each.name, each]));
  const ours = allNames(root);
  const records = new Map();
  for (let i = 0; i < packages.length; i += 8)
    await Promise.all(packages.slice(i, i + 8).map(async ({ name }) => records.set(name, await read(name))));
  const faults = [];
  const todo = new Map();
  for (const each of packages) {
    const record = records.get(each.name);
    const up = record === null ? undefined : entry(record, each.version);
    const versions = Object.keys(record?.versions ?? {}).filter((version) => version !== PLACEHOLDER);
    /** Taken by npm and not listed yet: never sent twice, and named, so none is dropped from the list in silence. */
    if (versions.length === 0) todo.set(each.name, { ...each, action: record !== null || sent[each.name] === each.version ? 'wait' : 'publish' });
    else if (up && !up._npmUser?.trustedPublisher && versions.length === 1 && !Object.hasOwn(confirmed, each.name))
      todo.set(each.name, { ...each, action: 'bind', integrity: up.dist?.integrity });
  }
  for (const each of todo.values()) {
    if (each.action === 'publish' && !each.open) faults.push(`${each.name}: its manifest has no "publishConfig": { "access": "public" }`);
    /** npm signs provenance in CI only, so a publish by hand would fail on it, and a dry run does not say so. */
    if (each.action === 'publish' && each.provenance) faults.push(`${each.name}: its manifest asks for provenance, which a publish by hand cannot give`);
    for (const need of each.needs) {
      if (!ours.has(need) || todo.has(need)) continue;
      const there = byName.get(need);
      if (!there) faults.push(`${each.name} needs ${need}, which is private here`);
      else if (!entry(records.get(need), there.version)) faults.push(`${each.name} needs ${need}@${there.version}, which is not on npm`);
    }
  }
  const order = [];
  const state = new Map();
  const visit = (each, path) => {
    if (state.get(each.name) === 'done') return;
    if (state.get(each.name) === 'open') {
      faults.push(`a cycle: ${[...path, each.name].join(' needs ')}`);
      return;
    }
    state.set(each.name, 'open');
    for (const need of [...each.needs].sort()) if (todo.has(need)) visit(todo.get(need), [...path, each.name]);
    state.set(each.name, 'done');
    order.push(each);
  };
  for (const each of todo.values()) visit(each, []);
  return { order, faults };
};

/** Packs `dir` into a directory of its own under `into`; the tarball's path, size and `sha512-…` integrity, read from its bytes. */
export const pack = async (root, { name, dir }, into, npm) => {
  const at = join(into, name.replace(/[^a-z0-9]+/gi, '-'));
  rmSync(at, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  const { code, output } = await npm(['pack', '--ignore-scripts', '--pack-destination', at], { cwd: join(root, dir) });
  const files = readdirSync(at).filter((file) => file.endsWith('.tgz'));
  if (code !== 0 || files.length !== 1) throw new Error(`${name}: npm pack failed\n${output}`);
  const bytes = readFileSync(join(at, files[0]));
  return { file: join(at, files[0]), size: bytes.length, integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}` };
};

/** What `npm trust list` printed, as one entry of the confirmed list; null when it shows no whole binding. */
export const bindingOf = (printed, day) => {
  const line = printed.split(/\r?\n/).map((each) => each.trim()).filter((each) => /^(type|id|file|repository|permissions): /.test(each)).join('; ');
  const found = { workflow: WORKFLOW, read: day, line };
  return confirmedFault(found) === undefined ? found : null;
};

const LIMIT = /E429|429 Too Many|rate.?limit/i;
/** Reads after a publish: the registry's caches may answer the old record for a while. */
const READS = 24;
const READ_EVERY_MS = 5000;
/** The pause npm's documentation asks for between `npm trust` calls. */
const TRUST_PAUSE_MS = 2000;

/**
 * **The registry's record of a package, or the start of one**: npm answers a new package's latest version at once and lists
 * the package itself minutes later ("Your package is being processed", more than two of them on 2026-12-23). Its whole
 * record is asked for first; where there is none, the one version it answers stands for it, with its bytes' integrity and
 * who published it. Null when npm knows neither.
 */
export const readNew = async (name, read) => {
  const whole = await read(name);
  if (whole !== null) return whole;
  const latest = await read(`${name}/latest`);
  return latest === null ? null : { 'dist-tags': { latest: latest.version }, versions: { [latest.version]: latest } };
};

/**
 * **One package, to its end**: publish the packed tarball, read it back, bind it, write what the binding reads into the
 * confirmed list. It throws at the first thing that is not as expected; nothing is tried again but the read. A refusal
 * that names a limit says to run again later, and is never retried here.
 *
 * `npm(args, { show })` runs npm: shown, it has the terminal, where npm asks for the second factor itself; otherwise its
 * output is returned.
 */
export const finish = async (root, each, tarball, { npm, read, wait, say, day }) => {
  const { name, version } = each;
  if (each.action === 'publish') {
    say(`${name}@${version}: publishing`);
    const { code, output } = await npm(['publish', tarball.file, '--access', 'public', '--ignore-scripts'], { show: true });
    if (code !== 0) {
      if (LIMIT.test(output)) throw new Error(`${name}: npm refused it for a limit. Run this again later; what is up stays up`);
      /** A refusal may come after the registry took it: say which. */
      const after = await read(name).catch(() => undefined);
      const is = after === undefined ? 'the registry could not be read, so whether it is up is not known' : after && entry(after, version) ? 'the registry has it' : 'the registry does not have it';
      throw new Error(`${name}: npm publish failed, and ${is}`);
    }
  }
  /** Read with no login, so a version found here is one anybody can install. */
  let up;
  for (let i = 0; i < READS && up === undefined; i++) {
    if (i > 0) await wait(READ_EVERY_MS);
    const record = await read(name);
    up = record === null ? undefined : entry(record, version);
  }
  if (up === undefined) throw new Error(`${name}@${version}: published, and not on the registry after ${(READS * READ_EVERY_MS) / 60_000} minutes. Run this again later`);
  if (up.dist?.integrity !== tarball.integrity)
    throw new Error(`${name}@${version}: the registry holds ${up.dist?.integrity}, and this tree packs ${tarball.integrity}. Not bound`);

  const list = async () => {
    const quiet = await npm(['trust', 'list', name], {});
    if (quiet.code === 0) return quiet.output;
    /** npm needs the terminal to ask for the second factor: ask there, then read again inside the minutes it grants. */
    await npm(['trust', 'list', name], { show: true });
    const again = await npm(['trust', 'list', name], {});
    if (again.code !== 0) throw new Error(`${name}: npm trust list failed\n${again.output}`);
    return again.output;
  };
  let binding = bindingOf(await list(), day);
  if (binding === null) {
    await wait(TRUST_PAUSE_MS);
    const { code } = await npm(['trust', 'github', name, '--file', WORKFLOW, '--repo', REPOSITORY, '--allow-publish', '-y'], { show: true });
    if (code !== 0) throw new Error(`${name}: it is on npm, and npm trust github failed. Run this again to bind it`);
    binding = bindingOf(await list(), day);
  }
  if (binding === null) throw new Error(`${name}: npm trust list shows no binding of ${REPOSITORY} and ${WORKFLOW}`);
  const at = join(root, CONFIRMED_LIST);
  const kept = JSON.parse(readFileSync(at, 'utf8'));
  kept.bindings = Object.fromEntries(Object.entries({ ...kept.bindings, [name]: binding }).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(at, `${JSON.stringify(kept, null, 2)}\n`);
  say(`${name}@${version}: up, and bound`);
};

/**
 * **Sends every package of `order`, one after another, and waits for none**: npm takes a new package at once and lists it
 * minutes later, so each is read back and bound by a later run. Each is written down the moment npm has taken it; a
 * refusal stops there, and a second run goes on from it.
 */
export const sendAll = async (root, order, tarballs, { npm, say }) => {
  const done = [];
  for (const { name, version } of order) {
    say(`${name}@${version}: publishing (${done.length + 1} of ${order.length})`);
    const { code, output } = await npm(['publish', tarballs.get(name).file, '--access', 'public', '--ignore-scripts'], { show: true });
    if (code !== 0)
      return { done, failed: name, why: LIMIT.test(output) ? `${name}: npm refused it for a limit. Run this again later; what is up stays up` : `${name}: npm publish failed. Nothing after it was sent` };
    writeFileSync(sentFile(root), `${JSON.stringify({ ...sentBefore(root), [name]: version }, null, 2)}\n`);
    done.push(name);
  }
  return { done };
};

/** How many packages go up before a person looks at them on npm: each run stops there once, when more are left. */
export const LOOK_AFTER = 4;

/** What npm holds for `each`, as anybody reads it: one line, for the person who looks. */
const heldLine = async (read, { name, version }) => {
  const record = await read(name);
  const up = record === null ? undefined : entry(record, version);
  return up === undefined
    ? `${name}@${version}: npm does not show it`
    : `${name}@${version}: latest ${record['dist-tags']?.latest}, ${up.dist?.fileCount ?? '?'} files, ${up.dist?.unpackedSize ?? '?'} B unpacked, https://www.npmjs.com/package/${name}`;
};

/**
 * Takes the list in order and stops at the first failure: what is done, and what is left. After the first `LOOK_AFTER`
 * it prints what npm holds for them and asks `goOn()`; a no ends the run there, with nothing half done, and a later run
 * takes up the rest.
 */
export const publishAll = async (root, order, tarballs, seams) => {
  const done = [];
  for (const each of order) {
    if (done.length === LOOK_AFTER) {
      for (const up of order.slice(0, LOOK_AFTER)) seams.say(await heldLine(seams.read, up));
      if (!(await seams.goOn(order.length - LOOK_AFTER))) return { done, stopped: true, left: order.slice(LOOK_AFTER).map(({ name }) => name) };
    }
    try {
      await finish(root, each, tarballs.get(each.name), seams);
    } catch (error) {
      return { done, failed: each.name, why: error.message, left: order.slice(done.length).map(({ name }) => name) };
    }
    done.push(each.name);
    await seams.wait(TRUST_PAUSE_MS);
  }
  return { done, left: [] };
};

/** A directory for the tarballs, in the checkout's own git directory: never committed, never in a package. */
export const tarballDir = (root) => join(git(root, 'rev-parse', '--absolute-git-dir').trim(), 'vera-first-publish');
