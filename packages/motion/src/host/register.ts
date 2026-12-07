/**
 * **One pack's rows and preset table, into the runtime of the bundle that imports this** (2026-12-07). Each bundle
 * inlines its own copy of this module and of `schema.js`, so `registerVocabulary` here is the importing bundle's own
 * registry: the scroll driver registers into the client's runtime, `renderMotion` into the server's, one source for
 * both. A pack's tick functions run only in a browser, so the caller that runs them passes its own `functions`.
 * Kept apart from `vocabulary.ts`, which every pack pastes in: the preset lookup pulls the value parser, which a pack
 * must not carry.
 */
import { parseValue } from '@verajs/shared-utils';
import { insert, registerVocabulary } from '../schema.js';
import type { VocabularyItem } from './vocabulary.js';

/**
 * Classic's preset lookup answered from the lean table: a name's row is the same motion text the host compiles, parsed
 * into the record classic's merge expects (`parseValue`: a null-prototype object, numbers as numbers, as classic's own
 * rows were). Registered only when a preset table arrives, so with no `presets` wired classic still says
 * `motion-presets-unwired`, and with one wired an unknown name still says `motion-preset-unknown`.
 */
const presetLookup = (table: Readonly<Record<string, string>>) => (name: string): Readonly<Record<string, unknown>> | null =>
  Object.prototype.hasOwnProperty.call(table, name) ? (parseValue(table[name]!) as Readonly<Record<string, unknown>>) : null;

export const accept = (item: VocabularyItem, functions?: (table: NonNullable<VocabularyItem['functions']>) => void): number => {
  registerVocabulary(item.rows);
  if (item.functions && functions) functions(item.functions);
  /**
   * **One resolver per table, however often a table arrives** (2026-12-07): `renderMotion` runs the page's wire on every
   * render, and an insert chain is deduped only by the function, so a new lookup per render grew the server's chain by one
   * resolver per page served. The resolver carries its table (a sigiled key, so the mangler keeps it), and a table already
   * in the chain is not registered again: the chain itself is the record, no state is kept beside it.
   */
  if (item.presets && !insert('preset').some((fn) => (fn as { _$pt$?: unknown })._$pt$ === item.presets))
    registerVocabulary({ on: 'preset', fn: Object.assign(presetLookup(item.presets), { _$pt$: item.presets }) });
  return 0;
};
