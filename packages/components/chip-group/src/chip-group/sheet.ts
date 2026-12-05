/**
 * **`<vera-chip-group>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`), keyed on our mark on the host
 * (`[data-vera-chip-group]`) and at zero specificity, so a page's own rule wins; `data-vera-look="none"` on the host drops it.
 *
 * The host, or a list that is its child, is a wrapping row with a gap; a list loses its markers and room for them. The chips keep
 * their own look (`@vera-components/chip`'s, or the page's).
 */
export const SHEET = '_$veraChipGroup$';

const HOST = '[data-vera-chip-group]:not([data-vera-look="none"])';

export const LOOK = `:where(${HOST},${HOST}>:is(ul,ol)){display:flex;flex-wrap:wrap;align-items:center;gap:8px}:where(${HOST}>:is(ul,ol)){margin:0;padding:0;list-style:none}`;
