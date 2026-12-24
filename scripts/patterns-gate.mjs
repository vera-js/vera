/**
 * **The shorter gate, for commits that touch `packages/patterns/` alone** (Brian, 2026-12-23): a pattern changes no byte of any
 * package, so it is run against the packages the full gate passed, in minutes. `scripts/patterns-scope.mjs` says whether a change
 * may take it, and refuses at one doubt. It builds nothing. The full gate runs the same two test files over every version, so
 * a component's change meets every pattern that is out; CI runs everything on each push, as for any commit.
 *
 *   node scripts/patterns-gate.mjs
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonicalCwd } from './fs-path.mjs';
import { heavyBatch } from './heavy-batch.mjs';
import { scopeOf } from './patterns-scope.mjs';
import { duration, runSteps } from './run-steps.mjs';
import { versions } from '../tests/pattern-rules.mjs';

const AIM_MS = 5 * 60 * 1000;
const LIMIT_MS = 10 * 60 * 1000;

canonicalCwd();
const begun = performance.now();
const { refusals, ids, shared } = scopeOf(process.cwd());

/** The steps, and the code to end with, which is set: `process.exit()` soon after a fetch can abort Node on Windows. */
const main = () => {
  const run = shared ? versions() : ids;
  console.log(`patterns gate: ${run.length > 0 ? run.join(', ') : 'no version changed, so no browser runs'}`);
  const cool = heavyBatch('patterns gate', { pause: false });
  const SUITES = ['patterns', 'patterns-scope', 'package-dirs', 'docs-site', 'us-spelling', 'no-private-pointers'].map((name) => `tests/${name}.test.mjs`);
  /** A step's own output is shown only when it is red, so the pictures' names come back by a file. */
  const list = join(tmpdir(), `vera-pattern-pictures-${process.pid}.txt`);
  process.env.VERA_PICTURES_LIST = list;
  const steps = [['rules', 'node', ['scripts/test-batch.mjs', '--light', 'node', '--conditions', 'development', '--test', ...SUITES]]];
  if (run.length > 0) {
    for (const engine of ['chromium', 'firefox', 'webkit'])
      steps.push([engine, 'node', ['scripts/test-batch.mjs', '--light', `VERA_BROWSERS=${engine}`, `VERA_PATTERNS=${run.join(',')}`, 'web-test-runner', '--config', 'web-test-runner.config.mjs', '--files', 'tests/browser/patterns.test.js']]);
    steps.push(['pictures', 'node', ['scripts/pattern-pictures.mjs', ...run]]);
  }
  const failed = runSteps(steps, { cool });
  const took = performance.now() - begun;
  console.log(`patterns gate: ${duration(took)}, aimed at ${duration(AIM_MS)}, red past ${duration(LIMIT_MS)}${took > AIM_MS ? ': OVER ITS AIM' : ''}`);
  if (existsSync(list)) {
    console.log(`the pictures were NOT LOOKED AT by this run; look at each before the push:\n${readFileSync(list, 'utf8')}`);
    rmSync(list);
  }
  return failed > 0 || took > LIMIT_MS ? 1 : 0;
};

if (refusals.length > 0) {
  console.error(`this change may not take the shorter gate:\n${refusals.map((one) => `  - ${one}`).join('\n')}`);
  process.exitCode = 1;
} else process.exitCode = main();
