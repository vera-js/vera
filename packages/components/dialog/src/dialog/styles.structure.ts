/**
 * **`<vera-dialog>` with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the page's
 * lock, the place of a dialog or a drawer, and a handle that a finger can drag. `styles.ts` is these and the look; the build of
 * `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraDialogStructure$';
/** The document's sheet: the scroll lock. */
export const LOCK_SHEET = '_$veraDialogLock$';

const DIALOG = ':where([data-vera-dialog]) > :where(dialog[data-vera-part="dialog"])';
export const D = ':where(dialog[data-vera-part="dialog"])';

/** The dialog's own child, so a handle inside another component there is left alone. */
export const HANDLE = ' > :where([data-vera-part="handle"])';

/**
 * `:has` crosses no shadow boundary, so the lock keys on the root's own mark, set while a dialog is open. Behavior, not look: `!important`, and so in no
 * layer, because many pages have `html{overflow-y:scroll}`, which would undo it.
 */
export const LOCK = ':root[data-vera-locked]{overflow:hidden!important}';
/** The scrollbar's room, in the layer. */
export const GUTTER = ':root[data-vera-locked][data-vera-scrolled]{scrollbar-gutter:stable}';

/** Where `placement-narrow` is the placement. A media query reads no custom property, so the width is fixed. */
export const NARROW = '(width<640px)';

/** Every rule of the four placements, for the hosts `on` selects: the sheet has them twice, once on each side of `NARROW`. */
const placed = (on: (edge: string) => string): string => {
  const at = (edge: string, rest = ''): string => `:where([data-vera-dialog]${on(edge)}) > ${D}${rest}`;
  return (
    `${at('end')},${at('start')}{margin-block:0;max-block-size:none;block-size:100dvh;border-radius:0}` +
    `${at('end')}{margin-inline:auto 0}` +
    `${at('start')}{margin-inline:0 auto}` +
    `${at('bottom')},${at('top')}{margin-inline:0;max-inline-size:none;inline-size:100%}` +
    `${at('bottom')}{margin-block:auto 0;border-end-start-radius:0;border-end-end-radius:0}` +
    `${at('top')}{margin-block:0 auto;border-start-start-radius:0;border-start-end-radius:0}`
  );
};

/** `rules` on each side of `NARROW`, for the hosts that have an edge there. */
export const sided = (rules: (on: (edge: string) => string) => string): string =>
  `@media (width>=640px){${rules((edge) => `[placement="${edge}"]`)}}` +
  `@media ${NARROW}{${rules((edge) => `:is([placement-narrow="${edge}"],[placement="${edge}"]:not([placement-narrow]))`)}}`;

export const RULES =
  /** `margin:auto` is the engine's own for a dialog, and centers it: a page's reset (`*{margin:0}`) takes that away. */
  `${DIALOG}{overscroll-behavior:contain;margin:auto}` +
  /** The place `:modal` has from the engine. With no top layer it needs a z-index, which a page's own rule can change. */
  `:where([data-vera-dialog][nonmodal]) > ${D}{position:fixed;inset:0;z-index:50}` +
  `${DIALOG}${HANDLE}{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}` +
  sided(placed);
