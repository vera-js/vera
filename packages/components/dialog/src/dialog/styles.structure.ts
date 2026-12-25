/**
 * **`<vera-dialog>` with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the page's
 * lock, the place of a dialog or a drawer, and a handle that a finger can drag. `styles.ts` is these and the look; the build of
 * `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { NARROW } from './narrow.js';

export const SHEET = '_$veraDialogStructure$';
/** The document's sheet: the scroll lock. */
export const LOCK_SHEET = '_$veraDialogLock$';

/** Where the marks stand: on the element around the `<dialog>`, or on the page's own `<dialog>`. `at` is the dialog, with a guard on what carries the marks, and what follows it. */
export type Form = { at: (guard?: string, rest?: string) => string; placement: string; narrow: string; nonmodal: string };
const D = ':where(dialog[data-vera-part="dialog"])';
export const TAG: Form = { at: (guard = '', rest = '') => `:where([data-vera-dialog]${guard}) > ${D}${rest}`, placement: 'placement', narrow: 'placement-narrow', nonmodal: '[nonmodal]' };

/** The dialog's own child, so a handle inside another component there is left alone. */
export const HANDLE = ' > :where([data-vera-part="handle"])';

/**
 * `:has` crosses no shadow boundary, so the lock keys on the root's own mark, set while a dialog is open. Behavior, not look: `!important`, and so in no
 * layer, because many pages have `html{overflow-y:scroll}`, which would undo it.
 */
export const LOCK = ':root[data-vera-locked]{overflow:hidden!important}';
/** The scrollbar's room, in the layer. */
export const GUTTER = ':root[data-vera-locked][data-vera-scrolled]{scrollbar-gutter:stable}';

/** Every rule of the four placements, for the marks `on` selects: the sheet has them twice, once on each side of `NARROW`. */
const placed = ({ at: dialog }: Form, on: (edge: string) => string): string => {
  const at = (edge: string): string => dialog(on(edge));
  return (
    `${at('end')},${at('start')}{margin-block:0;max-block-size:none;block-size:100dvh;border-radius:0}` +
    `${at('end')}{margin-inline:auto 0}` +
    `${at('start')}{margin-inline:0 auto}` +
    `${at('bottom')},${at('top')}{margin-inline:0;max-inline-size:none;inline-size:100%}` +
    `${at('bottom')}{margin-block:auto 0;border-end-start-radius:0;border-end-end-radius:0}` +
    `${at('top')}{margin-block:0 auto;border-start-start-radius:0;border-start-end-radius:0}`
  );
};

/** `rules` on each side of `NARROW`, for the marks that have an edge there. */
export const sided = (form: Form, rules: (form: Form, on: (edge: string) => string) => string): string =>
  `@media (width>=640px){${rules(form, (edge) => `[${form.placement}="${edge}"]`)}}` +
  `@media ${NARROW}{${rules(form, (edge) => `:is([${form.narrow}="${edge}"],[${form.placement}="${edge}"]:not([${form.narrow}]))`)}}`;

export const worksOf = (form: Form): string =>
  /** `margin:auto` is the engine's own for a dialog, and centers it: a page's reset (`*{margin:0}`) takes that away. */
  `${form.at()}{overscroll-behavior:contain;margin:auto}` +
  /** The place `:modal` has from the engine. With no top layer it needs a z-index, which a page's own rule can change. */
  `${form.at(form.nonmodal)}{position:fixed;inset:0;z-index:50}` +
  `${form.at()}${HANDLE}{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}` +
  sided(form, placed);

export const RULES = worksOf(TAG);
