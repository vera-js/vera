/**
 * **The loaders's options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production drops it).
 * `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { AutoloaderOptions, DirectiveLoaderOptions } from './types.js';

export const AUTOLOADER = {
  call: 'autoloader',
  argument: 2,
  keys: {
    extension: { kind: ['string'], default: '.js', description: "The file extension after a component's tag name." },
    resolve: { kind: ['function'], description: "Builds a tag's module URL in place of the default layout." },
  },
} as const satisfies OptionTable<AutoloaderOptions>;

export const DIRECTIVE_LOADER = {
  call: 'directiveLoader',
  argument: 2,
  keys: {
    extension: { kind: ['string'], default: '.js', description: "The file extension after a directive's name." },
    alias: { kind: ['object'], description: 'The module path for a name, for several names in one file.' },
    resolve: { kind: ['function'], description: "Builds a name's module path in place of the default layout." },
  },
} as const satisfies OptionTable<DirectiveLoaderOptions>;
