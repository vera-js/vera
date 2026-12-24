import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * The builds — the role-name grammar (design §16b): root = everything (wired: nothing),
 * `core` = the minimal heart, `standalone` = self-contained. `_`-prefixed members mangle, the
 * renderer's rule; cross-bundle surfaces (descriptor fields, seams, kind/thunk nodes, the
 * substrate stamp) are deliberately unprefixed.
 *
 * - `vera-directives` — engine + every pack, core INLINED in prod (paste-and-go; substrate
 *   adoption makes it safe beside vera.min.js — the engine uses the wired core's stamp).
 * - `vera-directives-reactivity` — the engine alone, core external in EVERY mode (store's
 *   precedent): the à-la-carte entry for pages that already load vera, and the artifact the §14
 *   budget is measured against.
 * - `vera-directives-standalone` — the engine alone with core's store machinery inlined, for
 *   pages with no vera at all that wire only custom directives.
 * - `vera-directives-core` — the kernel alone, nothing external.
 * - `vera-directives-interactions` / `vera-directives-expressions` — ADDITIVE packs: they import
 *   nothing from the engine (interactions reaches it through `Ctx`; expressions connects through
 *   `wireDirectives`' seams), so a multi-file CDN page cannot end up with two engines.
 */
export default [
  defaultRollupConfig(pkg.filename, ['@verajs/core'], /^_[a-z]/),
  defaultRollupConfig(`${pkg.filename}-reactivity`, ['@verajs/core'], /^_[a-z]/, { input: 'src/engine.ts', alwaysExternal: ['@verajs/core'] }),
  defaultRollupConfig(`${pkg.filename}-standalone`, ['@verajs/core'], /^_[a-z]/, { input: 'src/engine.ts' }),
  /**
   * `vera-directives-core` — the kernel alone: find, wire, watch, rebuild, tear down, and nothing
   * else. No grammar, no expression tier, no packs, and nothing external: it imports only its own
   * types, so it is standalone in every mode by construction. Packs never bundle it; the page imports
   * it once and wires packs into it, which is what keeps one kernel per page. Its entry also answers the engine; motion's
   * starters inline `kernel.ts` itself (`paths` in tsconfig.json) and do not.
   */
  defaultRollupConfig(`${pkg.filename}-core`, [], /^_[a-z]/, { input: 'src/core-entry.ts' }),
  defaultRollupConfig(`${pkg.filename}-interactions`, [], /^_[a-z]/, { input: 'src/interactions.ts' }),
  defaultRollupConfig(`${pkg.filename}-remote`, [], /^_[a-z]/, { input: 'src/remote.ts' }),
  defaultRollupConfig(`${pkg.filename}-query`, [], /^_[a-z]/, { input: 'src/query.ts' }),
  defaultRollupConfig(`${pkg.filename}-sensors`, [], /^_[a-z]/, { input: 'src/sensors.ts' }),
  defaultRollupConfig(`${pkg.filename}-expressions`, [], /^_[a-z]/, { input: 'src/expressions.ts' }),
  defaultRollupConfig(`${pkg.filename}-untrusted`, [], /^_[a-z]/, { input: 'src/untrusted.ts' }),
  /** Additive: the gate `interactions({ allowRefresh })` takes; imports nothing and holds no state. */
  defaultRollupConfig(`${pkg.filename}-allow-refresh`, [], /^_[a-z]/, { input: 'src/allow-refresh.ts' }),
  /** Additive: `data-vd-each`; it imports nothing and holds no state but a list's own rows. */
  defaultRollupConfig(`${pkg.filename}-each`, [], /^_[a-z]/, { input: 'src/each.ts' }),
  /** For tools, not for a page: the compiler with a `call`; it imports nothing. */
  defaultRollupConfig(`${pkg.filename}-compile`, [], /^_[a-z]/, { input: 'src/compile.ts' }),
  /** Additive: what `remote({ poll })` takes; its state is per element. */
  defaultRollupConfig(`${pkg.filename}-poll`, [], /^_[a-z]/, { input: 'src/poll.ts' }),
];
