/**
 * **<vera-menubar> with no look** (the `./structure` entry): the rule that holds under `data-vera-look="none"` too. `sheet.ts` is this and the look;
 * the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraMenubarStructure$';

/** A display of the look would win over the engine's own rule for `hidden`. */
export const RULES = ':where([data-vera-menubar][hidden]:not([hidden="until-found"])){display:none}';
