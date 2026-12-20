/**
 * **`<vera-toolbar>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`). Every rule is keyed on our mark
 * on the host (`[data-vera-toolbar]`) and the roles the element writes, and is zero specificity, so a page's own rule
 * wins; `data-vera-look="none"` on the host drops the look.
 *
 * The host is a wrapping flex row (a column when vertical) with a small gap, so the author's own controls keep their
 * own look. A separator is a 1px line across the axis. A pressed toggle and a checked radio are filled with the hover
 * color, so state shows without the author styling it; forced colors use `Highlight`. No glyph is drawn: a non-ASCII
 * character in `content` costs every engine a font fallback on first render.
 */
import { BORDER, HOVER, SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraToolbar$';

const HOST = ':where([data-vera-toolbar]:not([data-vera-look="none"]))';
const VERTICAL = ':where([data-vera-toolbar][aria-orientation="vertical"]:not([data-vera-look="none"]))';

export const LOOK =
  `:where([data-vera-toolbar]:not([data-vera-look="none"])${SHOWN}){display:flex;flex-wrap:wrap;align-items:center;gap:4px}` +
  `${VERTICAL}{flex-direction:column;flex-wrap:nowrap;align-items:stretch}` +
  `${HOST} :where([role="separator"]){align-self:stretch;margin:0 2px;border:none;inline-size:1px;block-size:auto;background:${BORDER}}` +
  `${VERTICAL} :where([role="separator"]){margin:2px 0;inline-size:auto;block-size:1px}` +
  `${HOST} :where(:is([role="radiogroup"],[role="group"])${SHOWN}){display:flex;gap:inherit}` +
  `${HOST} :where([aria-pressed="true"],[role="radio"][aria-checked="true"]){background:${HOVER}}` +
  '@media (forced-colors:active){' +
  `${HOST} :where([aria-pressed="true"],[role="radio"][aria-checked="true"]){background:Highlight;color:HighlightText}` +
  `${HOST} :where([role="separator"]){background:CanvasText}}`;
