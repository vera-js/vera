/**
 * **<vera-field> with no look** (the `./structure` entry): no rule at all. The messages that do not apply are `hidden`, which the engine hides.
 * `sheet.ts` is the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraFieldStructure$';
export const RULES = '';
