/**
 * Type-check every buildable package.
 *
 *   node scripts/typecheck.mjs
 *
 * The build uses `@rollup/plugin-typescript`, which transpiles but does not fail on type errors —
 * so before this existed the type layer gated nothing. A real error sat in `hydrate.ts` for an
 * unknown period: `nextSibling` annotated as `Node` where the surrounding code needed `ChildNode`,
 * caught only by running `tsc` by hand during the 2026-08-22 testing audit.
 *
 * Each package gets its own pass, then the root config gets one more. The root config is not a
 * duplicate: its `include` covers `examples/` and `tests/types/`, and its `paths` aliases resolve
 * every bare specifier to that package's `src`. So the root pass is what checks the API surface as
 * a consumer actually sees it, across package boundaries, rather than each package in isolation.
 *
 * `tests/types/public-api.ts` rides on that pass. It is type-level only — it never runs — and it
 * exists because the `.mjs` suites test built JavaScript and so cannot see the `.d.ts` layer at
 * all. `ref` shipped returning `{ value: T } | { value: { value: T } }` for exactly that long.
 */
import { execFileSync } from 'node:child_process';
import { npmCommand } from './npm.mjs';
import { packageFiles } from './packages.mjs';
import { clearTypecheckCaches } from './typecheck-caches.mjs';

/**
 * `tests/consumer` is last and is **not** a duplicate of the root pass. The root config aliases every
 * bare specifier to that package's `src` through `paths`, which is what makes it a cross-boundary
 * check and also what makes it blind to the `.d.ts` files a consumer installs. That config has no
 * `paths`, so imports resolve through `exports` -> `types` exactly as npm resolves them — and it
 * requires a build, because there is nothing to resolve to otherwise.
 */
const configs = [
  ...packageFiles('tsconfig.json'),
  'tsconfig.json',
  'tests/consumer/tsconfig.json',
  /**
   * The TSX pass is its own config because it needs the two options the docs tell a TSX app to set
   * — `"jsx": "preserve"` and `"types": ["@verajs/jsx"]` — and the sibling consumer config
   * deliberately sets `"types": []`. Checking the documented setup means compiling with it.
   */
  'tests/consumer/tsconfig.tsx.json',
];
/** Every pass reads from nothing: a cache under the root `dist/` carries the last run's verdicts (`typecheck-caches.mjs`). */
console.log(`cleared ${clearTypecheckCaches().length} cached type-check results`);
let failed = 0;

for (const config of configs) {
  const pkg =
    config === 'tsconfig.json'
      ? 'root (examples + tests/types)'
      : config === 'tests/consumer/tsconfig.json'
        ? 'consumer (shipped .d.ts)'
        : config === 'tests/consumer/tsconfig.tsx.json'
          ? 'consumer TSX (shipped .d.ts + JSX namespace)'
        : config.split('/')[1];
  try {
    execFileSync(...npmCommand('npx', ['tsc', '--noEmit', '-p', config]), { encoding: 'utf8', stdio: 'pipe' });
    console.log(`  ✓ ${pkg}`);
  } catch (error) {
    failed++;
    console.error(`  ✗ ${pkg}`);
    /**
     * A type error is on stdout; a `tsc` that crashed or was killed writes nothing there, so its stderr
     * and how it ended are printed too. Printing only stdout made a crashed pass a bare "Command
     * failed" with no reason (2026-11-25: one pass in a gate, which passed when run again).
     */
    const ended = error.signal ? `stopped by ${error.signal}` : `exit ${error.status}`;
    const said = [error.stdout, error.stderr].map((text) => (text ?? '').trim()).filter(Boolean).join('\n');
    console.error(`${said || error.message}\n(tsc ${ended})`.split('\n').map((l) => `      ${l}`).join('\n'));
  }
}

if (failed) {
  console.error(`\n${failed} package(s) failed type-checking.`);
  process.exit(1);
}
console.log(`\n${configs.length} configs type-check clean.`);
