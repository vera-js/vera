/**
 * **The production pass's development-only rows, skipped by name.** Imported FIRST by a file that holds one: it asks the
 * runner for the titles this pass leaves out (`PRODUCTION_SKIPS` in `web-test-runner.config.mjs`: the list in the
 * production pass, none in any other) and makes `it` a skip for exactly those, so the runner reports them skipped. A
 * top-level await, so it is done before the importing file's rows are declared.
 */
const titles = new Set(await (await fetch('/production-skips')).json());
const run = globalThis.it;
/** A row declared without its function is pending, as `it.skip` makes it: mocha's `it.skip` calls the global `it` so. */
const declare = (title, ...rest) => (titles.has(title) ? run(title) : run(title, ...rest));
declare.skip = run.skip;
declare.only = run.only;
globalThis.it = declare;
