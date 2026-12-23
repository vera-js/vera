/**
 * **The packs' options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production drops it).
 * `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { InteractionsOptions } from './interactions.js';
import type { RemoteOptions } from './remote.js';
import type { SensorsOptions } from './sensors.js';

export const INTERACTIONS = {
  call: 'interactions',
  argument: 0,
  keys: {
    allowUrls: { kind: ['boolean'], default: false, description: 'Let data-vd-style write values that load a URL.' },
    allowRefresh: { kind: ['function'], description: "What allowRefresh() returns, for a bound refresh's target." },
  },
} as const satisfies OptionTable<InteractionsOptions>;

export const REMOTE = {
  call: 'remote',
  argument: 0,
  keys: {
    allowAutoSend: { kind: ['boolean', 'function'], default: false, description: 'Let a fetch that runs with nobody acting send, not only read: all, or those a rule allows.' },
    allowedOrigins: { kind: ['array'], description: "Origins besides the page's own that may be asked for data." },
    headers: { kind: ['object'], description: 'Sent with every request.' },
    poll: { kind: ['function'], description: 'poll, from @verajs/directives/poll: lets a GET ask again on a rhythm.' },
    redirects: { kind: ['boolean'], default: false, description: 'Follow a redirect even when headers is set.' },
    socketMarkup: { kind: ['boolean'], default: false, description: 'Swap in markup that a same-origin WebSocket sends.' },
    socketSend: { kind: ['boolean'], default: false, description: "Let a stream's send key write to its WebSocket." },
  },
} as const satisfies OptionTable<RemoteOptions>;

export const SENSORS = {
  call: 'sensors',
  argument: 0,
  keys: {
    pointer: { kind: ['string'], description: 'The state key that follows the pointer over the whole page.' },
  },
} as const satisfies OptionTable<SensorsOptions>;
