/**
 * The whole gate, in one command, exiting nonzero if anything fails.
 *
 *   node scripts/gate.mjs
 *
 * Written after a commit went out with a failing `typecheck`: the ad-hoc shell loop being used
 * printed a ✗ and then carried on to `git commit`, because nothing consumed its result. A gate that
 * reports failure without preventing anything is not a gate.
 *
 * Mirrors `ci.yml` so a green run here means a green run there.
 */
import { heavyBatch } from './heavy-batch.mjs';
import { duration, runSteps } from './run-steps.mjs';
import { canonicalCwd } from './fs-path.mjs';
import { cleanHead, clearRecord, recordGreen } from './gate-record.mjs';

/** Every child inherits the canonical cwd, whichever shell launched this (scripts/fs-path.mjs). */
canonicalCwd();

const steps = [
  ['sync-packages', 'npm', ['run', 'check']],
  ['tag-release', 'node', ['scripts/tag-release.mjs', '--check']],
  /** Here a package npm has never seen is owed, not red; in CI it is red (`verdict`, `scripts/publisher-verdict.mjs`). */
  ['publishers', 'node', ['scripts/check-publishers.mjs', '--first-by-hand']],
  /**
   * **Before `typecheck`, because `typecheck`'s last pass reads generated files.**
   *
   * `scripts/typecheck.mjs` ends with `tests/consumer`, which resolves imports through each
   * package's `exports` → `types` exactly as npm does — and so reads `dist/development/*.d.ts` and
   * `packages/ssr/dist/vera/*.d.ts`. The script's own comment says that pass "requires a build"; the
   * gate did not do one, so it checked whatever declarations happened to be on disk.
   *
   * That fails safely in one direction and not the other. A *stale* declaration that is worse than
   * the source makes the gate fail for no reason, which is how this was noticed. A stale declaration
   * that is **better** than the source makes the gate pass over a real regression — demonstrated by
   * removing a `@template` annotation from `@verajs/ssr`, which turns both entry points into
   * `Promise<void>` for every consumer, and watching all twelve configs report clean.
   *
   * **From nothing** (Brian, 2026-10-09): `scripts/clean-build.mjs` clears every `.wireit` and `dist/` first, as CI
   * starts — a cached build cannot see an undeclared build edge, and four were found that way. It deletes what every
   * later step reads, so the gate is EXCLUSIVE: nothing else may build or test in this tree while it runs.
   */
  ['clean build (exclusive)', 'node', ['scripts/clean-build.mjs']],
  ['typecheck', 'npm', ['run', 'typecheck']],
  ['eslint', 'npx', ['eslint', '.']],
  ['size claims', 'node', ['scripts/sync-size-claims.mjs', '--check']],
  /** After the build: each package's production files against npm's of the same version (≈ 4 s for 15 packages; reads npm). */
  ['published bytes', 'node', ['scripts/check-published-bytes.mjs']],
  ['diagnostics', 'node', ['scripts/sync-diagnostics.mjs', '--check']],
  ['option schemas', 'node', ['scripts/sync-schemas.mjs', '--check']],
  ['entity table', 'node', ['scripts/gen-entities.mjs', '--check']],
  ['scoped-css cases', 'node', ['scripts/scoped-css-cases.mjs', '--check']],
  ['hydration fixture', 'node', ['scripts/build-hydration-fixture.mjs', '--check']],
  /**
   * **Its sibling was in this list and it was not, and it had drifted.** The browser suite compares
   * three renderings of the kitchen sink against committed markup, and a page cannot run `@verajs/ssr`, so
   * that markup cannot be produced in the browser. With nothing checking it, a fix to the server
   * left the fixture behind and 35 browser files went on asserting against markup no server emits —
   * green the whole time, which is the exact failure the script's own header says it exists to
   * prevent.
   */
  ['kitchen fixture', 'node', ['scripts/build-kitchen-fixture.mjs', '--check']],
  /** The components page is generated from every package's demo.ts and committed, so the browser suite operates it as
   *  a static page: drift means it shows states or components the source no longer has. */
  ['components page', 'node', ['scripts/build-components-page.mjs', '--check']],
  /**
   * Every component's surface contract: each custom-elements.json, or components.json where there is no element, must match its declared surfaces
   * (every `surface.ts` under `src/`), for every package that names one — a component API change
   * without its manifest diff refuses here, which is what makes the manifest a gate rather than a
   * promise. The runtime half (rendered DOM matches the declaration) lives in each component's
   * surface suite (tests/select-surface.test.mjs).
   */
  ['component manifests', 'node', ['scripts/generate-cem.mjs', '--check']],
  /** Each component as one readable file, made from its sheet and its options; it names the package's version. */
  ['kit files', 'node', ['scripts/component-kit.mjs', '--check']],
  /** The kit files of the components that are a look alone, made from their sheets. */
  ['kit files (looks)', 'node', ['scripts/component-kit-look.mjs', '--check']],
  ['search words', 'node', ['scripts/sync-search-words.mjs', '--check']],
  ['node (development)', 'npm', ['test']],
  ['node (production)', 'npm', ['run', 'test:prod']],
  /** The NODE builds — what Node and Vite load through a `node` export condition (minified, __DEV__ true): jsx's
   *  compiler. A third program, so its suites run against it too (2026-10-09). */
  ['node (node builds)', 'npm', ['run', 'test:node-builds']],
  /**
   * **The small tiers through core's applicable suites** (Brian, 2026-11-19): every suite in `tests/tier-skips.mjs`
   * under `VERA_TIER=lite|static`, against each tier's shipped bundle — a row that fails and is not on the list, or a
   * listed skip that names no row, fails the step.
   */
  ['tier suites (development)', 'npm', ['run', 'test:tiers']],
  ['tier suites (production)', 'npm', ['run', 'test:tiers:prod']],
  /**
   * **A server suite must see what it asserts is absent** (Brian approved, 2026-11-17): the SSR suites run under an
   * instrument that records a query coming back empty while a `<template>` holds a match — a served shadow root parses as
   * one in jsdom, and a security suite had searched an empty document on every run. ≈ 9 s.
   */
  ['blind queries', 'node', ['scripts/blind-queries.mjs']],
  ['browser × 3', 'npm', ['run', 'test:browser:all']],
];

/**
 * The gate is a heavy batch: caffeinated, paused and thermal-gated before every step (see `heavy-batch.mjs`). Its pause
 * before the first step is timed here, and each later wait by `runSteps`, so a slow gate shows where the time went.
 */
const begun = performance.now();
const cool = heavyBatch('gate');
const paused = performance.now() - begun;
if (paused >= 1000) console.log(`  (batch pause took ${duration(paused)})`);

/** A green gate records its commit and its built bytes, for the publish made by hand from this tree (`gate-record.mjs`). */
const root = process.cwd();
const beganOn = cleanHead(root);
clearRecord(root);
const failed = runSteps(steps, { cool });
if (failed === 0 && recordGreen(root, beganOn) === null) console.log('  (no record of this gate: the tree had changes, or the commit moved while it ran)');
process.exit(failed ? 1 : 0);
