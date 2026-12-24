/**
 * **<vera-transfer-list> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraTransferListStructure$';

const REMOVE = ' [data-vera-part="chosen"] button[data-vera-part="remove"]';

export const RULES =
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-transfer-list],[data-vera-transfer-list]${REMOVE}):where([hidden]:not([hidden="until-found"])){display:none}`;
