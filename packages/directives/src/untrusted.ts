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
import type { EngineConnector } from './types.js';

const SELECTOR = '[data-vd-untrusted]';

/**
 * Whether `node` sits on or under a marker, climbing through shadow hosts. One native `closest` per tree, then the
 * tree's root: a shadow root (node type 11) climbs to its host, a document or a detached top ends the climb. Never
 * `.host` on an element: an `<a>`'s or `<area>`'s is its URL host, a string. Two getters per ancestor instead read
 * +4.5–5.9% mount and +3.4–8.7% act on the same shadow-root pages.
 */
const refused = (node: Node): boolean => {
  for (let n: Node | null = node; n; ) {
    const el = n.nodeType === 1 ? (n as Element) : n.parentElement;
    if (el && el.closest(SELECTOR)) return true;
    const top = n.getRootNode();
    n = top.nodeType === 11 ? (top as ShadowRoot).host : null;
  }
  return false;
};

const connectUntrusted: EngineConnector = (seams) => seams.setRefuse(refused);

export const untrusted = bridge('untrusted', connectUntrusted);
