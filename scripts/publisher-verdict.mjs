/**
 * The rule `scripts/check-publishers.mjs` applies to each package, and its registry read, kept apart from the script's
 * top level so `tests/check-publishers.test.mjs` can hold both to recorded registry records with no network.
 */
import { setTimeout as sleep } from 'node:timers/promises';

/**
 * **One registry read is tried up to three times**, 0.5 s and then 1 s apart: a gate went red on one dropped request
 * ("fetch failed") and read green when rerun alone, so a single failed request is not a verdict. The retries cost at
 * most 1.5 s plus the timeouts. Three failures in a row stay red.
 */
export const TRIES = 3;
const BACKOFF_MS = 500;

/**
 * The registry's record of a package, `null` for one it does not know. A read that fails (refused, dropped, timed out,
 * any status but 200 or 404, a body that is not JSON) is tried again, up to `TRIES` in all, waiting `BACKOFF_MS` times
 * the retry's number before each; after the last it throws that failure, so an unread registry is red, never a pass.
 * `fetch` and `wait` are the test's seams.
 *
 * @param {string} name
 * @param {{ registry: string, fetch?: typeof globalThis.fetch, wait?: (ms: number) => Promise<unknown>, timeoutMs?: number }} options
 * @returns {Promise<any>}
 */
export const readRecord = async (name, { registry, fetch = globalThis.fetch, wait = sleep, timeoutMs = 15_000 }) => {
  let last;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    if (attempt > 1) await wait(BACKOFF_MS * (attempt - 1));
    try {
      const response = await fetch(`${registry}/${name.replace('/', '%2f')}`, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.ok) return await response.json();
      /** Its body is read by nobody, and an unread one holds its connection, and Node with it. */
      await response.body?.cancel();
      if (response.status === 404) return null;
      last = new Error(`the registry answered ${response.status} for ${name}`);
    } catch (error) {
      last = error;
    }
  }
  throw new Error(`${last instanceof Error ? last.message : String(last)} (${TRIES} tries)`);
};

/** The committed list of packages whose latest version was published by hand and whose Trusted Publisher binding was read. */
export const CONFIRMED_LIST = 'scripts/confirmed-publishers.json';

/**
 * What is wrong with one entry of `CONFIRMED_LIST`, or `undefined` for a whole one: the workflow file the binding names
 * (it must be `release.yml`, the file npm binds to), the day `npm trust list` was read, and that command's line for the
 * binding, its lines joined by "; ", which must give this repository and that file as it printed them.
 *
 * @param {unknown} confirmed
 * @returns {string | undefined}
 */
export const confirmedFault = (confirmed) => {
  const { workflow, read, line } = /** @type {{ workflow?: unknown, read?: unknown, line?: unknown }} */ (confirmed ?? {});
  if (workflow !== 'release.yml') return `names the workflow ${JSON.stringify(workflow)}, not "release.yml"`;
  if (typeof read !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(read)) return 'has no day it was read ("read": "YYYY-MM-DD")';
  /** `npm trust list` prints a binding over several lines (`type`, `id`, `file`, `repository`, `permissions`) and does not
   *  name the package, so the entry quotes them joined by "; ", and the two that decide are required as printed. */
  if (typeof line !== 'string' || !line.includes('repository: vera-js/vera;') || !line.includes('file: release.yml;'))
    return 'quotes no `npm trust list` binding with "repository: vera-js/vera" and "file: release.yml"';
  return undefined;
};

/**
 * The list's own faults: one red verdict for each entry that names no public package of this repository (`names`), so
 * a package renamed, made private or removed cannot leave an entry standing for a binding of nothing.
 *
 * @param {Record<string, unknown>} confirmed
 * @param {ReadonlySet<string>} names
 * @returns {{ verdict: 'red', why: string }[]}
 */
export const listFaults = (confirmed, names) =>
  Object.keys(confirmed)
    .filter((name) => !names.has(name))
    .map((name) => ({ verdict: 'red', why: `${CONFIRMED_LIST} has an entry for ${name}, which is no public package here: remove it` }));

/**
 * The names in the confirmed list whose latest version came from the trusted publisher, which `verdict` calls red: what
 * `--remove-published` takes out. A name npm does not know stays; it is not this one's to judge.
 *
 * @param {Record<string, unknown>} confirmed
 * @param {(name: string) => Promise<any>} read
 * @returns {Promise<string[]>}
 */
export const stale = async (confirmed, read) => {
  const names = Object.keys(confirmed);
  const gone = [];
  for (let i = 0; i < names.length; i += 8)
    await Promise.all(names.slice(i, i + 8).map(async (name) => {
      const found = await read(name);
      if (found !== null && entry(found, found['dist-tags']?.latest)?._npmUser?.trustedPublisher) gone.push(name);
    }));
  return gone.sort();
};

/** A version's entry, read as the record's own key only (a version is never a prototype name, but the rule is one rule: `check-publishers`' `--read` takes it from here). */
export const entry = (record, version) => (record.versions && Object.hasOwn(record.versions, version) ? record.versions[version] : undefined);

/** The version npm itself lists for a new package while it works on the real one, and leaves beside it (seen 2026-12-23). */
export const PLACEHOLDER = '0.0.0-stage';

/** The versions somebody published: all a record lists but npm's placeholder. */
export const publishedVersions = (record) => Object.keys(record?.versions ?? {}).filter((version) => version !== PLACEHOLDER);

/**
 * The verdict for one package, from its registry record (`null` when the registry has none), the version the tree
 * holds and its entry in `CONFIRMED_LIST` (`undefined` when it has none): `skip` when that version is already published
 * (this release does not publish it), else `ok` or `red`.
 *
 * **A package's first version is published by hand, by rule** (docs/RELEASING.md), so its latest version shows no
 * trusted publisher until CI has published once. The registry cannot show the binding itself (`npm trust list` needs
 * the owner's second factor), so a person reads it and enters it in `CONFIRMED_LIST`, and that entry stands for it
 * here. **An entry is red once the latest version came from the trusted publisher**: CI has shown the binding by then,
 * and an entry left behind would stand for a binding nobody reads again.
 *
 * **`firstByHand`: a package npm has never seen is `owed`, not red.** The commit that makes a package public is gated before
 * its first publish and pushed after it, so that gate meets exactly such packages. Only the gate asks for it; CI does not,
 * so a push made before the publish is red there. Every other verdict is the same. **A record that lists only npm's
 * `PLACEHOLDER` is such a package still**: its version is not there to install.
 *
 * @param {string} name
 * @param {string} version
 * @param {null | { 'dist-tags'?: { latest?: string }, versions?: Record<string, { _npmUser?: { name?: string, trustedPublisher?: unknown } }> }} record
 * @param {unknown} [confirmed]
 * @param {{ firstByHand?: boolean }} [options]
 * @returns {{ verdict: 'skip' | 'ok' | 'owed' | 'red', why: string }}
 */
export const verdict = (name, version, record, confirmed, { firstByHand = false } = {}) => {
  const isStaged = record !== null && entry(record, PLACEHOLDER) !== undefined && publishedVersions(record).length === 0;
  const isNew = record === null || isStaged;
  const state = isStaged ? `is not published yet (npm lists only its own ${PLACEHOLDER})` : 'was never published';
  if (isNew && firstByHand && confirmed === undefined)
    return { verdict: 'owed', why: `${name} ${state}: ${version} is published by hand from this commit, before it is pushed (node scripts/first-publish.mjs)` };
  /** Sent already: told to publish it, a person would send it twice. */
  if (isStaged) return { verdict: 'red', why: `${name} ${state}: once npm lists ${version}, bind it (node scripts/first-publish.mjs), then release it` };
  if (record === null)
    return { verdict: 'red', why: `${name} ${state}: publish ${version} by hand and configure its Trusted Publisher, then release it` };
  const latest = record['dist-tags']?.latest;
  const user = latest === undefined ? undefined : entry(record, latest)?._npmUser;
  if (confirmed !== undefined && user?.trustedPublisher)
    return { verdict: 'red', why: `${name}: latest ${latest} came from the trusted publisher, so its entry in ${CONFIRMED_LIST} stands for nothing now: remove it` };
  /** Before `skip`: a bad entry is red on the commit that adds it, not first at its package's next release. */
  const fault = confirmed === undefined ? undefined : confirmedFault(confirmed);
  if (fault) return { verdict: 'red', why: `${name}: its entry in ${CONFIRMED_LIST} ${fault}` };
  if (entry(record, version)) return { verdict: 'skip', why: `${name}@${version} is already published` };
  if (user?.trustedPublisher) return { verdict: 'ok', why: `${name}: latest ${latest} came from the trusted publisher, so ${version} can publish from CI` };
  if (confirmed !== undefined) {
    const { read, line } = /** @type {{ read: string, line: string }} */ (confirmed);
    return { verdict: 'ok', why: `${name}: latest ${latest} was published by hand; its binding was read on ${read} (${line}), so ${version} can publish from CI` };
  }
  return {
    verdict: 'red',
    why: `${name}: latest ${latest ?? '(none)'} was published by ${user?.name ?? 'an unknown user'}, not the trusted publisher; configure ${name}'s Trusted Publisher on npm, read it with \`npm trust list ${name}\` and enter that line in ${CONFIRMED_LIST} before releasing ${version}`,
  };
};
