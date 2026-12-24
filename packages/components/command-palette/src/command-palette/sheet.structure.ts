/**
 * **<vera-command-palette> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the dialog in the middle of the window, the list that scrolls in itself and shows the best match first, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraCommandPaletteStructure$';

const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const RULES =
  /** The engine's own for a dialog, and what centers it: a page's reset takes that away. The look has its own room above. */
  ':where([data-vera-command-palette="dialog"]){margin:auto;margin-block-start:var(--_vera-command-palette-above,auto)}' +
  ':where([data-vera-command-palette="list"]){box-sizing:border-box;max-block-size:min(24em,60vh);overflow:auto;overscroll-behavior:contain}' +
  /**
   * A column, ordered or not: rows in an order of the element's take it from `order`, which only a flex or grid box reads, and one
   * layout either way, since margins that collapse in block flow add up in flex. A page's own flex or grid wins and reads it too.
   */
  ':where([data-vera-command-palette="list"],[data-vera-command-palette="group"]){display:flex;flex-direction:column}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-command-palette-host]${HIDDEN},[data-vera-command-palette]${HIDDEN}){display:none}`;
