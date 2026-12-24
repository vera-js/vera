/**
 * **The menu's rules**, adopted into the editor's own root, keyed on the menu's own mark and at zero specificity, so a page's rule wins: in a document any in
 * no layer, in a shadow root any with a weight. The list itself looks as every list of suggestions does (`suggestionLook`).
 */
import { FG_MUTED, lookedUnder, suggestionKept, suggestionLook } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraMarkdownSuggest$';
export const MARK = 'data-vera-suggest';

/** The menu has the editor's own `data-vera-look` on it, as it was when it opened. */
const MENU = `[${MARK}="menu"]`;
const { look, forced } = suggestionLook(MARK, MENU);
const part = (name: string): string => `:where([${MARK}="${name}"]${lookedUnder(MENU)})`;

export const LOOK =
  look +
  `${part('list')}{min-inline-size:12em}` +
  `${part('group-label')}{padding:6px 8px 2px;color:${FG_MUTED};font-size:.85em}` +
  `${part('option-icon')}{display:inline-block;min-inline-size:1.5em;margin-inline-end:.25em;text-align:center}` +
  `@media (forced-colors:active){${forced}}` +
  /* From here on, what holds with the look off too. */
  suggestionKept(MARK) +
  /** The box around it lets a press through, and may be higher than the list. */
  `:where([${MARK}="list"]){min-block-size:0;pointer-events:auto}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([${MARK}][hidden]){display:none}`;
