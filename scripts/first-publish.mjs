/**
 * **A package's first publish, made by hand** (docs/RELEASING.md, Adding a package): CI cannot make it, because npm binds
 * a trusted publisher only to a package that exists.
 *
 *   node scripts/first-publish.mjs             # the plan: every check, each package packed and dry-run, nothing sent
 *   node scripts/first-publish.mjs --publish   # the publish, in a real terminal: npm asks for the second factor itself
 *
 * What it publishes comes from the manifests alone: every public package npm has never seen, each after the ones it
 * needs. Run it on that commit, gated and NOT pushed. One at
 * a time it publishes the packed tarball, reads it back and compares its integrity, binds the package to `release.yml`,
 * and enters the binding in `scripts/confirmed-publishers.json`. After the first four it shows what npm holds for them and
 * asks before it goes on. It stops at the first failure; run again, it takes up
 * where the registry says it stopped. It reads and stores no token.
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
import { checkoutFaults, npmFault, pack, planOf, publishAll, readNew, tarballDir } from './first-publish-steps.mjs';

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

const stop = (lines) => {
  for (const line of lines) console.error(`✗ ${line}`);
  process.exit(1);
};

const faults = checkoutFaults(root);
if (publishing && process.env.VERA_NPM_REGISTRY) faults.push('VERA_NPM_REGISTRY is set: a publish goes to npm itself');
if (publishing && !(process.stdin.isTTY && process.stdout.isTTY)) faults.push('--publish needs a real terminal: npm asks for the second factor there');
const old = npmFault((await npm(['--version'])).output);
if (old) faults.push(old);
if (publishing && (await npm(['whoami'])).code !== 0) faults.push('npm is not logged in: npm login, then run this again');

const confirmed = JSON.parse(readFileSync(CONFIRMED_LIST, 'utf8')).bindings;
const plan = await planOf(root, { read, confirmed }).catch((error) => stop([...faults, `the registry could not be read: ${error.message}`]));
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
if (plan.order.length === 0) process.exit(0);
if (!publishing) {
  console.log('Checked, nothing sent. To publish: node scripts/first-publish.mjs --publish');
  process.exit(0);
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
const ended = await publishAll(root, plan.order, tarballs, {
  npm, read, wait, day,
  say: (line) => console.log(line),
  goOn: (left) => typed(`Look at them on npm. Type go on for the other ${left}, anything else to stop here: `, 'go on'),
});
console.log(`${ended.done.length} of ${plan.order.length} done.`);
if (ended.failed) stop([ended.why, `left: ${ended.left.join(', ')}`]);
if (ended.stopped) {
  console.log(`Stopped as asked. Run this again for the other ${ended.left.length}; until then ${CONFIRMED_LIST} is changed and stays uncommitted.`);
  process.exit(0);
}
console.log(`Next: commit ${CONFIRMED_LIST}, node scripts/tag-release.mjs, and one atomic push (docs/RELEASING.md).`);
