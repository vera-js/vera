/**
 * **The drawn checkboxes of `<vera-tree selection="checkbox">`**: a sheet of its own, adopted beside the tree's by a tree that
 * has them alone, zero specificity as every rule of the tree's is, and gone with `data-vera-look="none"`.
 *
 * The box is the label's `::after`, put between the chevron (`::before`) and the content by `order`, so no node is added to the
 * author's markup. Its states are read from the item's `aria-checked`. The check and the dash are gradients in the box's text
 * color, as `<vera-checkbox>`'s are: a character costs a font fallback each, and an image in a `data:` URL is refused by a strict
 * `img-src`. Forced colors would erase a gradient, so there the box takes the system's colors itself.
 */
import { ACCENT, ACCENT_FG, BORDER_CONTROL, CHECKABLE_PRINTED, SURFACE } from '@verajs/components-utils';

export const CHECKS_SHEET = '_$veraTreeChecks$';

const TREE = ':where([data-vera-tree][selection="checkbox"]:not([data-vera-look="none"])) :where([data-vera-part="tree"])';
/** The boxes of the items `state` is true of. */
const box = (state = ''): string => `${TREE} :where([role="treeitem"][aria-checked]${state} > [data-vera-part="label"])::after`;
const DISABLED = ':is([aria-disabled="true"],[aria-disabled="true"] *)';

/** A stroke from one corner of its own box to the other: `angle` picks the diagonal, `from` and `to` its thickness. */
const stroke = (angle: string, from: string, to: string): string => `linear-gradient(${angle},transparent ${from},currentColor ${from} ${to},transparent ${to})`;
/** A short stroke down to the right, then a long one up to the right, meeting at the bottom. */
const CHECK = `${stroke('45deg', '35%', '65%')} left .18em top .44em/.27em .27em no-repeat,${stroke('-45deg', '41%', '59%')} left .39em bottom .29em/.44em .44em no-repeat`;
const DASH = 'linear-gradient(currentColor,currentColor) center/.56em .11em no-repeat';

export const CHECKS_LOOK =
  `${TREE} :where([role="treeitem"][aria-checked] > [data-vera-part="label"])::before{order:-2}` +
  `${box()}{content:"";order:-1;flex:none;box-sizing:border-box;inline-size:1em;block-size:1em;border-radius:.25em;background:${SURFACE};box-shadow:inset 0 0 0 1px ${BORDER_CONTROL};color:${ACCENT_FG};${CHECKABLE_PRINTED}}` +
  `${box('[aria-checked="true"]')}{background:${CHECK},${ACCENT};box-shadow:none}` +
  `${box('[aria-checked="mixed"]')}{background:${DASH},${ACCENT};box-shadow:none}` +
  `${box(DISABLED)}{opacity:.5}` +
  /** The rename field starts its text where the label's starts: after the box and the gap beside it too. */
  `${TREE} :where([role="treeitem"][aria-checked] > [data-vera-part="rename"]){max-inline-size:calc(100% - 2.5em - 1px);margin-inline-start:calc(2.5em + 1px)}` +
  '@media (forced-colors:active){' +
  `${box()}{forced-color-adjust:none;background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText;color:CanvasText}` +
  `${box(DISABLED)}{opacity:1;box-shadow:inset 0 0 0 1px GrayText;color:GrayText}}`;
