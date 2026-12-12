/**
 * **The browser suite on every engine, each run even when an earlier one failed** (2026-11-23). The steps were chained
 * with `&&`, so a Firefox red skipped WebKit in the gate and in CI and its result was never read. Each engine is its own
 * `test-batch.mjs` run, as before; the exit is non-zero when any engine failed, and the failed engines are named last.
 * Node, not a shell `;`/`exit $r` form, which `cmd` (npm on Windows) does not run.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ENGINES = ['chromium', 'firefox', 'webkit'];
/** `VERA_ENGINES=webkit` (comma-separated) runs those alone: CI gives each engine its own job. An unknown name is refused. */
const engines = (process.env.VERA_ENGINES ?? ENGINES.join(',')).split(',').map((name) => name.trim());
const unknown = engines.filter((name) => !ENGINES.includes(name));
if (unknown.length > 0 || engines.length === 0) {
  console.error(`VERA_ENGINES names no engine here: ${unknown.join(', ') || '(empty)'}; one or more of ${ENGINES.join(', ')}`);
  process.exit(1);
}

const failed = [];
/** Each engine four times: the suite under Playwright's launch, `tests/browser/limits/` under the engine's own history limits, `tests/browser/held/` with select's window held, and the production pass. */
for (const engine of engines) {
  for (const [limits, held] of [['0', '0'], ['1', '0'], ['0', '1']]) {
    const run = spawnSync(process.execPath, ['scripts/test-batch.mjs', '--light', `VERA_BROWSERS=${engine}`, `VERA_DEFAULT_LIMITS=${limits}`, `VERA_HELD_WINDOW=${held}`, 'web-test-runner', '--config', 'web-test-runner.config.mjs'], { stdio: 'inherit' });
    if (run.status !== 0) failed.push(`${engine}${limits === '1' ? ' (default limits)' : held === '1' ? ' (window held)' : ''} (${run.status ?? run.signal})`);
  }
  /**
   * Then the production pass (`VERA_DIST=production`: the declared files against the `.min` bundles). Red as well when
   * its control passed no row: a pass that never loaded its control reads green on nothing.
   */
  const report = join(tmpdir(), `vera-production-control-${process.pid}-${engine}.json`);
  rmSync(report, { force: true });
  const run = spawnSync(process.execPath, ['scripts/test-batch.mjs', '--light', `VERA_BROWSERS=${engine}`, 'VERA_DIST=production', `VERA_PRODUCTION_REPORT=${report}`, 'web-test-runner', '--config', 'web-test-runner.config.mjs'], { stdio: 'inherit' });
  const control = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : { files: 0, passed: 0 };
  rmSync(report, { force: true });
  if (run.status !== 0) failed.push(`${engine} (production) (${run.status ?? run.signal})`);
  else if (control.files !== 1 || control.passed === 0) failed.push(`${engine} (production: its control ran ${control.files} file(s), ${control.passed} row(s) passed)`);
}
if (failed.length > 0) {
  console.error(`browser suite failed on: ${failed.join(', ')}`);
  process.exit(1);
}
