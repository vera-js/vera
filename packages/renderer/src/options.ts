/**
 * **The renderer's and slots' options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production
 * drops it). `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { RendererOptions, SlotsOptions } from './types.js';

export const RENDERER = {
  call: 'renderer',
  argument: 0,
  keys: {
    allowRefresh: { kind: ['function'], description: "What allowRefresh() returns, for a bound refresh's target." },
    foreignNodes: { kind: ['string'], values: ['drop', 'preserve'], default: 'drop', description: 'What a template change does to nodes placed in a shadow component by hand.' },
    shadow: { kind: ['string', 'boolean', 'object'], values: ['open', 'closed'], default: false, description: 'The root of a component that names none; false is light DOM.' },
  },
} as const satisfies OptionTable<RendererOptions>;

export const SLOTS = {
  call: 'slots',
  argument: 0,
  keys: {
    observeSlots: { kind: ['string'], values: ['lazy', 'eager'], default: 'lazy', description: "When a light component's children are watched: once a slot renders, or from its first render." },
  },
} as const satisfies OptionTable<SlotsOptions>;
