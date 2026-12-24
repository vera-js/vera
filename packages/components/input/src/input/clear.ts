/** **Clearing an input**, the tag's or the page's own. */
import { writeField } from '@verajs/components-utils';
import type { ClearState } from './decide.js';

/** The clear decision's view of the input, read now. `:disabled` covers a disabled `<fieldset>` around it. */
export const stateOf = (input: HTMLInputElement): ClearState => ({
  /** Text that is no number reads as '' from a number input, and is still there to clear. */
  value: input.value === '' && input.validity.badInput ? '?' : input.value,
  disabled: input.matches(':disabled'),
  readOnly: input.readOnly,
  expanded: input.getAttribute('aria-expanded'),
});

/**
 * **Clears through the platform's own editing**, so the input's undo history keeps the text: `select()` then
 * `execCommand('delete')` fires a trusted `input` (`deleteContentBackward`) that frameworks see as typing, and Ctrl/Cmd+Z
 * restores it (measured on Chromium 151, Firefox 153 and WebKit 26.5; the value setter dropped the undo stack on all
 * three). It undoes as the user's own deletion does, no better: Playwright's WebKit 27.2 on macOS usually folds a
 * delete that follows typing into the typing's undo step, Backspace's too, and no selection change made here opens a
 * new step (measured 2026-11-22). Only where `execCommand` refuses does the setter run, with an `input` and a
 * `change` built from the input's own window, so a framework's `instanceof` checks see their realm's classes.
 *
 * The two paths differ on `change`, on purpose: the platform's editing fires it at blur, as for typing, while the
 * setter fires it at once, since a value set by script leaves the input clean and no `change` would ever come.
 */
export const clear = (input: HTMLInputElement): void => {
  input.focus();
  input.select();
  const doc = input.ownerDocument;
  /** jsdom and some embedded engines have no execCommand at all: a missing one is a refusal, never a throw. */
  if (typeof doc.execCommand === 'function' && doc.execCommand('delete')) return;
  const win = doc.defaultView;
  if (win === null) return;
  /** The prototype's setter, not the instance's: React 19 tracks a controlled value through an own-property setter. */
  writeField(input, '');
  input.dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  input.dispatchEvent(new win.Event('change', { bubbles: true }));
};
