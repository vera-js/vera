import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * Eleven builds: three of them the ADOPTION surface (the lean entries the embedder calculus was
 * run on), one first-party seam, and the lean host with its driver and modules:
 *
 * - `vera-motion` — `./core` (and the package root): compiler + writer, no engine, no packs.
 *   The bundle whose published size the adoption story quotes.
 * - `vera-motion-ssr` — `renderMotion` for a server document; what the CLI drives.
 * - `vera-motion-client` — the READER: delivery + drive + functions, NO compiler — the
 *   front-end cost for embedders whose server generates everything.
 * - `vera-motion-internal` — the first-party embedder surface (directives' retired September motion
 *   pack wired it); no stability promise beyond the two first parties.
 * - `vera-motion-host` — `./host`: the lean host for the directives kernel (`data-vd-motion` compiled into
 *   content-named rules). It never contains the kernel: the page wires it into its one kernel.
 * - `vera-motion-transition` — `./transition`: the play-once driver the lean host runs on.
 * - `vera-motion-scroll` — `./scroll`: the scrub driver (`play: 'scroll'`), native `view()` where it can.
 * - `vera-motion-host-ssr` — `./host-ssr`: the lean host on a server (`renderHostMotion`, `scrollElements`).
 * - `vera-motion-presets`, `-springs`, `-stagger` — the lean host's opt-in vocabulary modules.
 * - `vera-motion-starter` — `./starter`: the reveal page in one file, the directives kernel INLINED with the host,
 *   the play-once driver and the presets; the other packs wire into its kernel.
 *
 * Everything inlines in every mode: this package deliberately shares no runtime state with any
 * other (its registries are its own), so the CDN two-bundle rule holds by construction.
 */
export default [
  defaultRollupConfig(pkg.filename, [], /^_[a-z]/, { input: 'src/core-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-ssr`, [], /^_[a-z]/, { input: 'src/ssr-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-client`, [], /^_[a-z]/, { input: 'src/client-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-internal`, [], /^_[a-z]/, { input: 'src/internal-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-host`, [], /^_[a-z]/, { input: 'src/host-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-transition`, [], /^_[a-z]/, { input: 'src/transition-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-scroll`, [], /^_[a-z]/, { input: 'src/scroll-entry.ts' }),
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
