/**
 * **The field drawn as text**, adopted by the element into the root it renders in (`adoptOwnSheet`).
 *
 * - **Keyed on the mark the element writes** (`data-vera-inline-edit`), never the tag, at zero specificity (`:where`), so a page's rule wins: in a document
 *   any in no layer, in a shadow root any with a weight. `data-vera-look="none"` on the field, or on what is around it, drops the look.
 * - **It says at rest that it can be edited**: a dotted underline at 3:1 (`--vera-border-control`). Hover and focus draw the box,
 *   whose edge is always there and transparent, so nothing moves. Forced colors paint a transparent edge, which there says that it is a field.
 * - **Focus sets the text's color with the box's**, so a field whose text is inherited white stays readable on the surface.
 * - **It is as wide as its text** where the engine has `field-sizing`; elsewhere the engine's own width.
 */
import { BORDER_CONTROL, FG, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraInlineEditLook$';

const on = (more = ''): string => `:where([data-vera-inline-edit]:not([data-vera-look="none"],[data-vera-look="none"] *)${more})`;

export const RULES =
  `${on()}{box-sizing:border-box;min-block-size:24px;min-inline-size:3ch;max-inline-size:100%;margin:0;padding:.125em .375em;border:1px solid transparent;` +
  `border-block-end:1px dotted ${BORDER_CONTROL};border-radius:calc(${RADIUS} * .5);background:transparent;color:inherit;font:inherit;field-sizing:content}` +
  `${on(':hover')}{border:1px solid ${BORDER_CONTROL}}` +
  `${on(':focus')}{border:1px solid ${BORDER_CONTROL};background:${SURFACE};color:${FG}}` +
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${on('[aria-busy="true"]')}{opacity:.6;cursor:progress}`;
