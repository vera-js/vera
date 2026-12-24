/**
 * **<vera-listbox> with no look** (the `./structure` entry): the rules that hide what is `hidden`, the controls in the rows
 * among them, which hold under `data-vera-look="none"` too.
 * `sheet.ts` is this and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraListboxStructure$';

export const RULES =
  /** A display of the look would win over the engine's own rule for `hidden`. The controls are hidden by it too. */
  ':where([data-vera-listbox][hidden]:not([hidden="until-found"]),[data-vera-listbox] [hidden]:not([hidden="until-found"])){display:none}';

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** The one rule a page cannot win by accident: `input{display:block}` would put a control back inside an option. */
  ':where([data-vera-listbox] [role="option"]) :where(input[hidden]){display:none!important}';
