/**
 * **The open cell's field and the focus ring**, adopted by the element into the root it renders in (`adoptOwnSheet`).
 *
 * - **Keyed on the marks the element writes**, never the tag, at zero specificity (`:where`), so any rule a page writes wins.
 * - The editor is over its cell, above a sticky header, and the cell's own size; its place is written on it.
 * - The ring is inside the cell: a scroller would cut one drawn outside.
 */
import { DANGER, FG, FOCUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraDataGridLook$';

/** All of it holds with no look to turn off: where the open field is, and what says where the focus is. */
export const WORKS =
  `:where(table[data-vera-data-grid]) :where(td,th):where(:focus-visible){outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `:where(table[data-vera-data-grid]) :where(td,th):where([tabindex]){scroll-margin-block-start:3.5em}` +
  `:where([data-vera-data-grid][data-vera-part="editor"]){position:absolute;z-index:3;box-sizing:border-box}` +
  `:where([data-vera-data-grid][data-vera-part="editor"]>:is(input,select,textarea)){box-sizing:border-box;inline-size:100%;block-size:100%;margin:0;padding:.25em .5em;border:2px solid ${FOCUS};background:${SURFACE};color:${FG};font:inherit}` +
  `:where([data-vera-data-grid][data-vera-part="editor"]>[aria-invalid="true"]){border-color:${DANGER}}` +
  `:where([data-vera-data-grid][data-vera-part="editor"]>[data-vera-part="message"]:not([hidden])){position:absolute;inset-block-start:100%;inset-inline-start:0;padding:.25em .5em;background:${SURFACE};color:${DANGER};font:inherit;inline-size:max-content;max-inline-size:20em}`;
