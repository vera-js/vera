/**
 * `bridge` — how a pack reaches the engine layer, whichever host wires it.
 *
 * A pack is engine-shaped: descriptors with `setup`/`apply` and value classes, or an engine connector that calls
 * `EngineSeams` members (`reject`, `setParse`, `setEvalExpr`, `action`, `prose`). Two hosts can call it, and both
 * answer the same question, `seam('reactivity')`:
 * - **the engine layer** (today's engine, and `/reactivity` on the kernel) answers with its registrar, which connects
 *   the pack exactly as it always has;
 * - **the kernel** answers with whatever was contributed under that name: the registrar when `/reactivity` is already
 *   wired, or the list of packs waiting for it. The first pack to find nothing contributes that list, a plain array;
 *   `/reactivity` takes every pack off it when it arrives and points the list's `push` at its registrar, so a pack
 *   wired later reaches the engine through the same call. The list is contributed once and then mutated, so the
 *   kernel's one-holder rule holds, and wiring order never matters.
 *
 * So `wireDirectives([reactivity, interactions, sensors])` works in any order with one verb, the kernel gains no bytes,
 * and a pack's internals do not change: only its export goes through here. **Every host answering the one call is what
 * keeps this small:** it is pasted into every pack bundle, so each pack carries one lookup and one `push`, not a test
 * for which host called it and a branch per host (measured: about 120 B gz per pack for the two-branch form).
 *
 * **A pure function in its own module**, inlined per pack bundle like `dual`: it holds no state of its own (the list
 * lives in the kernel's seams).
 */
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import type { Directive, EngineConnector, EngineSeams, KernelSeams } from './types.js';

declare const __DEV__: boolean;

/** What a pack hands the engine layer: its descriptors, or its engine connector. */
export type BridgeItem = Directive | readonly Directive[] | EngineConnector;

/**
 * What `seam('reactivity')` answers: the engine layer's registrar, or the kernel's list of packs waiting for one (an
 * array, whose own `push` the engine layer later points at its registrar).
 */
export type BridgeRegistrar = { push: (item: BridgeItem) => unknown };

/** A connector either host can call. */
export type Bridged = (seams: EngineSeams | KernelSeams) => void;

/**
 * Wrap a pack's engine `item` as a connector for either host. `name` is the pack's name, for the development
 * warning when no engine layer is ever wired.
 */
export const bridge = (name: string, item: BridgeItem): Bridged => (seams) => {
  let to = seams.seam('reactivity') as BridgeRegistrar | undefined;
  if (!to) (seams as KernelSeams).contribute('reactivity', (to = [] as BridgeItem[]));
  to.push(item);
  if (__DEV__) {
    /**
     * A pack wired with no engine layer would wait on the list forever while its markup did nothing. Checked once,
     * after the scripts that run before the page is parsed (module scripts run before DOMContentLoaded): an engine
     * layer wired in any of them still counts. One wired later, by a dynamic import, is still taken from the list
     * when it arrives; the warning only says it was not there yet.
     */
    const check = (): void => {
      if ((to as BridgeItem[]).length) {
        console.warn(diagnostic('directives', name, 'pack-needs-reactivity', PROSE['pack-needs-reactivity']!(name)));
      }
    };
    const later = (): void => void setTimeout(check, 0);
    if (typeof document !== 'undefined' && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', later, { once: true });
    } else later();
  }
};
