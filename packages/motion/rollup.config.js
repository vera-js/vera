import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * Fourteen builds: the server emitter, one first-party seam, and the lean host with its drivers and modules.
 * The bare name `vera-motion` was retired with `./core` and `./client` (2026-12-12) and no build takes it: a stale
 * `vera-motion.min.js` must never resolve to a different bundle.
 *
 * - `vera-motion-ssr` — `renderMotion` for a server document; what the CLI drives.
 * - `vera-motion-internal` — the first-party embedder surface (directives' retired September motion
 *   pack wired it); no stability promise beyond the two first parties.
 * - `vera-motion-host` — `./host`: the lean host for the directives kernel (`data-vd-motion` compiled into
 *   content-named rules). It never contains the kernel: the page wires it into its one kernel.
 * - `vera-motion-intersection` — `./intersection`: the play-once driver the lean host runs on.
 * - `vera-motion-scroll` — `./scroll`: the scrub driver (`play: 'scroll'`), native `view()` where it can.
 * - `vera-motion-scroll-css` — `./scroll-css`: the native-only scrub driver (`view()`, no script fallback).
 * - `vera-motion-pointer-css` — `./pointer-css`: the pointer scrub as CSS (a paused animation seeked by `--vm-p`).
 * - `vera-motion-tilt` — `./tilt`: the device's tilt as pointer sources for `./pointer-css`.
 * - `vera-motion-host-ssr` — `./host-ssr`: the lean host on a server (`renderHostMotion`, `scrollElements`).
 * - `vera-motion-presets`, `-springs`, `-stagger` — the lean host's opt-in vocabulary modules.
 * - `vera-motion-starter` — `./starter`: the reveal page in one file, the directives kernel INLINED with the host,
 *   the play-once driver and the presets; the other packs wire into its kernel.
 *
 * Everything inlines in every mode: this package deliberately shares no runtime state with any
 * other (its registries are its own), so the CDN two-bundle rule holds by construction.
 */
export default [
  defaultRollupConfig(`${pkg.filename}-ssr`, [], /^_[a-z]/, { input: 'src/ssr-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-internal`, [], /^_[a-z]/, { input: 'src/internal-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-host`, [], /^_[a-z]/, { input: 'src/host-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-intersection`, [], /^_[a-z]/, { input: 'src/intersection-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-scroll`, [], /^_[a-z]/, { input: 'src/scroll-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-scroll-css`, [], /^_[a-z]/, { input: 'src/scroll-css-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-pointer-css`, [], /^_[a-z]/, { input: 'src/pointer-css-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-tilt`, [], /^_[a-z]/, { input: 'src/tilt-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-paint`, [], /^_[a-z]/, { input: 'src/paint-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-path`, [], /^_[a-z]/, { input: 'src/path-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-sequence`, [], /^_[a-z]/, { input: 'src/sequence-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-split`, [], /^_[a-z]/, { input: 'src/split-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-host-ssr`, [], /^_[a-z]/, { input: 'src/host-ssr-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-presets`, [], /^_[a-z]/, { input: 'src/presets-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-springs`, [], /^_[a-z]/, { input: 'src/springs-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-stagger`, [], /^_[a-z]/, { input: 'src/stagger-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-starter`, [], /^_[a-z]/, { input: 'src/starter-entry.ts' }),
];
