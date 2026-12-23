import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * One build per entry: the server emitter, one first-party seam, and the lean host with its drivers and modules.
 * The bare name `vera-motion` was retired with `./core` (2026-12-12) and is reused for the package root's bundle
 * (2026-12-21); `tests/motion-bundles.test.mjs` asserts the built file exports `motion` and none of the retired
 * `./core`'s names, so a stale `./core` file under that name fails it.
 *
 * - `vera-motion-ssr` — `renderMotion` for a server document; what the CLI drives.
 * - `vera-motion-internal` — the first-party embedder surface (directives' retired September motion
 *   pack wired it); no stability promise beyond the two first parties.
 * - `vera-motion-host` — `./host`: the lean host for the directives kernel (`data-vd-motion` compiled into
 *   content-named rules). It never contains the kernel: the page wires it into its one kernel.
 * - `vera-motion-intersection` — `./intersection`: the play-once driver the lean host runs on.
 * - `vera-motion-kinetics` — `./kinetics`: the scrub driver (`play: 'scroll'`), native `view()` where it can.
 * - `vera-motion-scroll` — `./scroll`: the native-only scrub driver (`view()`, no script fallback).
 * - `vera-motion-pointer` — `./pointer`: the pointer scrub as CSS (a paused animation seeked by `--vm-p`).
 * - `vera-motion-tilt` — `./tilt`: the device's tilt as pointer sources for `./pointer`.
 * - `vera-motion-host-ssr` — `./host-ssr`: the lean host on a server (`renderHostMotion`; `./ssr` builds the whole-page one).
 * - `vera-motion-presets`, `-springs`, `-stagger` — the lean host's opt-in vocabulary modules.
 * - `vera-motion-keyframes` — `./keyframes`: multi-step plays and `loop` for the lean host, as a CSS animation.
 * - `vera-motion-tween` — `./tween`: a number over time; no element, no kernel.
 * - `vera-motion-playback` — `./playback`: play, pause, reverse and seek an element's motion from script.
 * - `vera-motion` — the package root: the whole motion bundle (the host, the play-once, scroll and pointer drivers, the
 *   presets, and `motion`, which wires the five), no kernel.
 * - `vera-motion-starter` — `./starter`: the reveal page in one file, the directives kernel INLINED with the root's bundle;
 *   the other packs wire into its kernel.
 * - `vera-motion-starter-lite` — `./starter-lite`: the reveal page at its smallest, the kernel INLINED with the host, the
 *   play-once driver and the presets.
 *
 * Everything inlines in every mode: this package deliberately shares no runtime state with any
 * other (its registries are its own), so the CDN two-bundle rule holds by construction.
 */
export default [
  defaultRollupConfig(`${pkg.filename}-ssr`, [], /^_[a-z]/, { input: 'src/ssr-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-internal`, [], /^_[a-z]/, { input: 'src/internal-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-host`, [], /^_[a-z]/, { input: 'src/host-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-intersection`, [], /^_[a-z]/, { input: 'src/intersection-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-kinetics`, [], /^_[a-z]/, { input: 'src/kinetics-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-scroll`, [], /^_[a-z]/, { input: 'src/scroll-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-pointer`, [], /^_[a-z]/, { input: 'src/pointer-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-tilt`, [], /^_[a-z]/, { input: 'src/tilt-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-paint`, [], /^_[a-z]/, { input: 'src/paint-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-path`, [], /^_[a-z]/, { input: 'src/path-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-sequence`, [], /^_[a-z]/, { input: 'src/sequence-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-split`, [], /^_[a-z]/, { input: 'src/split-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-host-ssr`, [], /^_[a-z]/, { input: 'src/host-ssr-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-presets`, [], /^_[a-z]/, { input: 'src/presets-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-springs`, [], /^_[a-z]/, { input: 'src/springs-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-stagger`, [], /^_[a-z]/, { input: 'src/stagger-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-keyframes`, [], /^_[a-z]/, { input: 'src/keyframes-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-tween`, [], /^_[a-z]/, { input: 'src/tween-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-playback`, [], /^_[a-z]/, { input: 'src/playback-entry.ts' }),
  defaultRollupConfig(pkg.filename, [], /^_[a-z]/, { input: 'src/root-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-starter`, [], /^_[a-z]/, { input: 'src/starter-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-starter-lite`, [], /^_[a-z]/, { input: 'src/starter-lite-entry.ts' }),
];
