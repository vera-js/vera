/**
 * **A package's first publish, made by hand** (docs/RELEASING.md, Adding a package): CI cannot make it, because npm binds
 * a trusted publisher only to a package that exists.
 *
 *   node scripts/first-publish.mjs             # the plan: every check, each package packed and dry-run, nothing sent
 *   node scripts/first-publish.mjs --publish   # the publish, in a real terminal: npm asks for the second factor itself
 *
 * What it publishes comes from the manifests alone: every public package npm has never seen. Run it on that commit, gated
 * and NOT pushed. **It takes two runs, some minutes apart**: npm takes a new package at once and lists it minutes later. The
 * first sends every packed tarball, one after another, and waits for none. The next reads each back, compares its
 * integrity, binds the package to `release.yml`, and enters the binding in `scripts/confirmed-publishers.json`; one npm
 * does not list yet is left for another run, and is never sent twice. It stops at the first failure; run again, it takes up
 * where it stopped. It reads and stores no token.
 *
 * `VERA_NPM_REGISTRY` names another registry, for the plan's reads only: with `--publish` it is refused.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { canonicalCwd } from './fs-path.mjs';
import { npmCommand } from './npm.mjs';
import { CONFIRMED_LIST, readRecord } from './publisher-verdict.mjs';
import { checkoutFaults, npmFault, pack, planOf, publishAll, readNew, sendAll, sentBefore, tarballDir } from './first-publish-steps.mjs';

canonicalCwd();
const root = process.cwd();
const publishing = process.argv.includes('--publish');
const registry = (process.env.VERA_NPM_REGISTRY ?? 'https://registry.npmjs.org').replace(/\/$/, '');
const read = (name) => readNew(name, (path) => readRecord(path, { registry }));

/** npm, shown (it has the terminal; its errors are kept as well as printed) or quiet (its output is returned). */
const npm = (args, { show = false, cwd = root } = {}) =>
  new Promise((ended) => {
    const [file, argv] = npmCommand('npm', args);
    const child = spawn(file, argv, { cwd, stdio: show ? ['inherit', 'inherit', 'pipe'] : ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const keep = (chunk) => {
      output += chunk;
    };
    child.stdout?.on('data', keep);
    child.stderr.on('data', (chunk) => {
      keep(chunk);
      if (show) process.stderr.write(chunk);
    });
    child.on('error', (error) => ended({ code: 1, output: String(error) }));
    child.on('close', (code) => ended({ code: code ?? 1, output }));
  });

/** Ends the run where it is thrown, with each reason on a line of its own. */
class Stopped extends Error {}
const stop = (lines) => {
  throw new Stopped(lines.map((line) => `✗ ${line}`).join('\n'));
};

/**
 * The whole run; it returns where there is nothing more to do. The code is set and Node ends by itself, at once, since `fetch`'s
 * idle connections do not hold it: `process.exit()` right after a `fetch` can abort Node on Windows, in place of the code it
 * was given (nodejs/node#56645; `tests/exit-after-fetch.test.mjs`).
 */
const main = async () => {
  const faults = checkoutFaults(root);
  if (publishing && process.env.VERA_NPM_REGISTRY) faults.push('VERA_NPM_REGISTRY is set: a publish goes to npm itself');
  if (publishing && !(process.stdin.isTTY && process.stdout.isTTY)) faults.push('--publish needs a real terminal: npm asks for the second factor there');
  const old = npmFault((await npm(['--version'])).output);
  if (old) faults.push(old);
  if (publishing && (await npm(['whoami'])).code !== 0) faults.push('npm is not logged in: npm login, then run this again');

  const confirmed = JSON.parse(readFileSync(CONFIRMED_LIST, 'utf8')).bindings;
  const plan = await planOf(root, { read, confirmed, sent: sentBefore(root) }).catch((error) => stop([...faults, `the registry could not be read: ${error.message}`]));
  faults.push(...plan.faults);
  /** The plan is printed whatever is wrong, so one run shows everything there is to fix. */
  console.log(plan.order.length ? `${plan.order.length} to do, in this order:` : 'Nothing to do: npm has every public package, and each one is bound.');
  const tarballs = new Map();
  /** Four at a time: each is an npm process of its own. */
  for (let i = 0; i < plan.order.length; i += 4)
    await Promise.all(
      plan.order.slice(i, i + 4).map(async (each) => {
        try {
          const tarball = await pack(root, each, tarballDir(root), npm);
          tarballs.set(each.name, tarball);
          if (each.action === 'bind' && each.integrity !== tarball.integrity) faults.push(`${each.name}@${each.version} is on npm with other bytes than this tree packs`);
          if (each.action === 'publish' && !publishing) {
            const dry = await npm(['publish', tarball.file, '--access', 'public', '--ignore-scripts', '--dry-run']);
            if (dry.code !== 0) faults.push(`${each.name}: the dry run failed\n${dry.output}`);
          }
        } catch (error) {
          faults.push(error.message);
        }
      }),
    );
  plan.order.forEach((each, i) =>
    console.log(`${String(i + 1).padStart(3)}  ${each.action.padEnd(7)}  ${each.name}@${each.version}  ${tarballs.get(each.name)?.size ?? '?'} B  ${tarballs.get(each.name)?.integrity.slice(0, 19) ?? ''}`));
  if (faults.length) stop(faults);
  if (plan.order.length === 0) return;
  if (!publishing) {
    console.log('Checked, nothing sent. To publish: node scripts/first-publish.mjs --publish');
    return;
  }

  /** One question, and whether the answer is exactly `word`. Its reader is closed at once: npm needs the terminal to itself. */
  const typed = async (question, word) => {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question(question);
    ask.close();
    return answer.trim() === word;
  };
  if (!(await typed('A publish cannot be taken back. Type publish to begin: ', 'publish'))) stop(['nothing was sent']);
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  /** Every new package is sent first, and none is waited for; then the ones npm lists already are read back and bound. */
  const only = (action) => plan.order.filter((each) => each.action === action);
  const say = (line) => console.log(line);
  const sent = await sendAll(root, only('publish'), tarballs, { npm, say });
  if (sent.failed) stop([sent.why, `${sent.done.length} of ${only('publish').length} sent`]);
  const ended = await publishAll(root, only('bind'), tarballs, { npm, read, wait, day, say, goOn: async () => true });
  if (ended.failed) stop([ended.why, `left to bind: ${ended.left.join(', ')}`]);
  const waiting = sent.done.length + only('wait').length;
  console.log(`${sent.done.length} sent, ${ended.done.length} bound, ${waiting} for npm to list.`);
  console.log(
    waiting
      ? `Run this again in ten minutes, to bind them. Until then ${CONFIRMED_LIST} is changed and stays uncommitted.`
      : `Next: commit ${CONFIRMED_LIST}, node scripts/tag-release.mjs, and one atomic push (docs/RELEASING.md).`,
  );
};

try {
  await main();
} catch (error) {
  /** A fault this script did not name keeps its stack. */
  console.error(error instanceof Stopped ? error.message : error);
  process.exitCode = 1;
}
