/**
 * **Core's options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production drops it).
 * `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { InitOptions } from './types.js';

/** Core's own keys. A wired module adds its own (`VeraInitOptions`), which development reads from its `'init'` hook. */
export const INIT = {
  call: 'init',
  argument: 0,
  keys: {
    foreignNodes: { kind: ['string'], values: ['drop', 'preserve'], description: "What a new template does with nodes it did not render. Left out, the app's renderer() setting, else 'drop'." },
    host: { kind: ['element'], required: true, description: 'The component: this, in connectedCallback.' },
    persist: { kind: ['number'], default: 0, description: 'Seconds a removed component is kept paused before it is torn down.' },
    shadow: { kind: ['string', 'boolean', 'object'], values: ['open', 'closed'], description: "The component's root: a mode, a ShadowRootInit, or false for light DOM. Left out, the app's renderer() setting, else light DOM." },
  },
} as const satisfies OptionTable<Omit<InitOptions, keyof VeraInitOptions>>;
