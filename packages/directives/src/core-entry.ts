/**
 * `@verajs/directives/core` — the kernel, and its answer to the full engine on the same page.
 *
 * Both read `data-vd-*`, so the engine meets the names this kernel runs and cannot know them. It asks the document before
 * it reports one (`heldElsewhere` in `engine.ts`): a `vera-holds` event, its `detail` the name, canceled by the kernel that
 * runs it. An event of its own, not `vera-kernel`, since a kernel from an older release answers that one without reading
 * what was asked; this one it never hears, and the name stays unknown. A kernel with a namespace holds no `data-vd-*` name.
 *
 * Here and not in `kernel.ts`, because motion's starters inline the kernel and are measured to the byte: they do not
 * answer (the README says so).
 */
import { holds } from './kernel.js';
export { deactivate, namespace, observe, strict, trust, wireDirectives } from './kernel.js';

/** Never under the SSR shim, as the kernel itself. */
if (typeof document !== 'undefined' && !(globalThis as { _$ssr$?: boolean })._$ssr$)
  document.addEventListener('vera-holds', (event) => {
    if (holds((event as CustomEvent<string>).detail)) event.preventDefault();
  });
