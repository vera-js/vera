/**
 * **The browser suite on every engine, each run even when an earlier one failed** (2026-11-23). The steps were chained
 * with `&&`, so a Firefox red skipped WebKit in the gate and in CI and its result was never read. Each engine is its own
 * `test-batch.mjs` run, as before; the exit is non-zero when any engine failed, and the failed engines are named last.
 * Node, not a shell `;`/`exit $r` form, which `cmd` (npm on Windows) does not run.
 */
import { spawnSync } from 'node:child_process';

const ENGINES = ['chromium', 'firefox', 'webkit'];
/** `VERA_ENGINES=webkit` (comma-separated) runs those alone: CI gives each engine its own job. An unknown name is refused. */
const engines = (process.env.VERA_ENGINES ?? ENGINES.join(',')).split(',').map((name) => name.trim());
const unknown = engines.filter((name) => !ENGINES.includes(name));
if (unknown.length > 0 || engines.length === 0) {
  console.error(`VERA_ENGINES names no engine here: ${unknown.join(', ') || '(empty)'}; one or more of ${ENGINES.join(', ')}`);
  process.exit(1);
}

const failed = [];
/** Each engine twice: the suite under Playwright's launch, then `tests/browser/limits/` under the engine's own history limits. */
for (const engine of engines) {
  for (const limits of ['0', '1']) {
    const run = spawnSync(process.execPath, ['scripts/test-batch.mjs', '--light', `VERA_BROWSERS=${engine}`, `VERA_DEFAULT_LIMITS=${limits}`, 'web-test-runner', '--config', 'web-test-runner.config.mjs'], { stdio: 'inherit' });
    if (run.status !== 0) failed.push(`${engine}${limits === '1' ? ' (default limits)' : ''} (${run.status ?? run.signal})`);
  }
}
if (failed.length > 0) {
  console.error(`browser suite failed on: ${failed.join(', ')}`);
  process.exit(1);
}
