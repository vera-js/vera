/**
 * **The sheet of `icon.css`**, written by the build (`scripts/component-css.mjs`): an icon is as large as a letter, and is not squeezed in a row. A `width` or a `height` of its
 * own stands, which a rule here would win over.
 */
const ICON = 'svg[data-vera-icon]:not([data-vera-look="none"]';
export const layered = `:where(${ICON})){flex:none}:where(${ICON},[width])){inline-size:1em}:where(${ICON},[height])){block-size:1em}`;
