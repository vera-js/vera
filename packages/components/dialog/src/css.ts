import { SHOWN } from '@verajs/components-utils';
import { lookOf } from './dialog/look.js';
import { ANIMATION, BESIDE, PLAIN, WANTED } from './dialog/plain-names.js';
import { GUTTER, RULES } from './dialog/styles.js';
import { worksOf } from './dialog/styles.structure.js';
import type { Form } from './types.js';

const FORM: Form = { at: (guard = '', rest = '') => `:where(${PLAIN}${guard})${rest}`, placement: 'data-vera-placement', narrow: 'data-vera-placement-narrow', nonmodal: BESIDE };
/**
 * How the script of the plain form hears of what fires no event: one the page wants open is drawn unseen for the frame it takes to hear it and show it, and an open modal
 * that was moved is a modal no more. See `plain-form.ts` in components-utils.
 */
const HEARD =
  `:where(${WANTED}:not([open])${SHOWN}){display:block;visibility:hidden;position:fixed;animation:${ANIMATION} 1ms}` +
  `:where(${PLAIN}[open]:not(:modal,${BESIDE})){animation:${ANIMATION} 1ms}` +
  `@keyframes ${ANIMATION}{}`;

/** **The sheet of `dialog.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-dialog>` adopts, the page's lock among them, and the plain form's. */
export { LOCK as unlayered } from './dialog/styles.js';
export const layered = RULES + lookOf(FORM) + worksOf(FORM) + HEARD + GUTTER;
