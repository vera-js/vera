/**
 * **<vera-combobox> with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too. `sheet.ts` is these
 * and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { suggestionKept } from '@verajs/components-utils';

export const SHEET = '_$veraComboboxStructure$';
const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const RULES =
  suggestionKept('data-vera-combobox-part') +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-combobox]${HIDDEN},[data-vera-combobox-part]${HIDDEN}){display:none}`;
