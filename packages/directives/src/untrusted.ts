/**
 * `untrusted` — the pack that makes `data-vd-untrusted` refuse. A STANDALONE ADDITIVE ENTRY like `expressions`: it
 * imports nothing from the engine at runtime and reaches it through the connector `wireDirectives` hands seams to.
 *
 * Wired, nothing activates on or under a marked element, no delegated handler under it runs, a node added under it
 * stays inert, and a marker arriving on a live region tears it down. The reach is the kernel's: the marked element
 * itself or any ancestor, across shadow hosts. A page that puts users' HTML on the page wires it before activation:
 * `wireDirectives([untrusted, expressions, interactions])`.
 *
 * **Opt-in, so a page that marks nothing pays nothing** (Brian, 2026-12-13). The climb runs for every added node, every
 * attribute record and every delegated handler; built into the engine it read +2.4–5.9% mount and +2.1–7.8% act on
 * pages of 300 shadow-root toggles (Chromium 159, Firefox 159, WebKit 27.2). Unwired, the engine runs no climb and
 * development warns once per marked element it meets (`untrusted-not-wired`). The kernel
 * (`@verajs/directives/core`) has the marker built in and needs no pack.
 */
import { bridge } from './bridge.js';
import { own } from './own-reads.js';
import type { EngineConnector, Own } from './types.js';

const SELECTOR = '[data-vd-untrusted],[data-vd-untrusted] *';
/** Called on the node, never asked of it: a form's field can stand in for any of them (`own-reads.ts`). */
const [matches, rootOf, typeOf, parentOf] = own('matches getRootNode nodeType parentElement') as [Own<boolean>, Own<Node>, Own<number>, Own<Element | null>];

/**
 * Whether `node` sits on or under a marker, climbing through shadow hosts. One native `matches` per tree, whose
 * selector climbs (16 deep in WebKit 444 ns by `closest`, 289 so), then the
 * tree's root: a shadow root (node type 11) climbs to its host, a document or a detached top ends the climb. Never
 * `.host` on an element: an `<a>`'s or `<area>`'s is its URL host, a string. Two getters per ancestor instead read
 * +4.5–5.9% mount and +3.4–8.7% act on the same shadow-root pages.
 */
const refused = (node: Node): boolean => {
  for (let n: Node | null = node; n; ) {
    const el = typeOf.call(n) === 1 ? n : parentOf.call(n);
    if (el && matches.call(el, SELECTOR)) return true;
    const top: Node = rootOf.call(n);
    n = typeOf.call(top) === 11 ? (top as ShadowRoot).host : null;
  }
  return false;
};

const connectUntrusted: EngineConnector = (seams) => seams.setRefuse(refused);

export const untrusted = bridge('untrusted', connectUntrusted);
