/**
 * **The remote pack's own diagnostics — DEVELOPMENT ONLY** (2026-10-09). One table per pack
 * entry, as the renderer's entries keep theirs, so `vera-directives-remote`'s development bundle carries its own
 * prose and not the engine's whole table. Its codes join directives' published `diagnostics.json`
 * (`scripts/sync-diagnostics.mjs`) and its manifest (`tests/diagnostics-table.test.mjs`).
 */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  /** Advisory, not a refusal: the swap is the page's own markup; a refresh in it navigates on every engine. */
  'remote-swapped-refresh': () => [
    'the swapped markup holds a <meta http-equiv="refresh">, and a refresh inserted into the page navigates it, on every engine, though script in the same markup does not run.',
    'If the server writes user content into this fragment, escape it there; a refresh the page means belongs in its own markup or in script, not in a fragment.',
  ],
  /** Not a refusal: the request itself works on its trigger. */
  'fetch-poll-unwired': () => [
    '`every` needs the poll module, and the page did not hand it to remote(), so this asks only on its trigger.',
    "Import { poll } from '@verajs/directives/poll' and wire remote({ poll }).",
  ],
  /** Advisory, not a refusal: the request is fine; what a shared link opens is what breaks. */
  'fetch-feed-depth': (key) => [
    `this accumulating feed's "${key}" is URL-bound through data-vd-query, so a shared link opens with holes — the middle pages were DOM, not URL.`,
    `A feed shares a POSITION: an item fragment (#id), or a server cursor the establishment request can start from. Keep "${key}" out of data-vd-query.`,
  ],
};
