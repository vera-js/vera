/** **@vera-components/otp-input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'otp-input-tag-goes': (markup) => [
    'does nothing that marks on your own <input> do not, and goes away in the next minor version.',
    `Import '@vera-components/otp-input/plain', link otp-input.css, and write ${markup}. The button that shows a masked code stands where you like, with the input's id: <button type="button" data-vera-part="reveal" aria-controls="code" aria-pressed="false">Show code</button>.`,
  ],
  'otp-input-wrong-element': (tag) => [`is on a <${tag}>.`, 'Write the mark on the <input>.'],
  'otp-input-long': (length) => [`has a maxlength of ${length}, and otp-input.css has boxes for 12 at most.`, 'Use a plain input for a code that long.'],
  'otp-input-no-input': () => [
    'holds no text input, so there is nowhere to type the code and nothing is served: there is no default render, because a control the script made would be no control before the script runs.',
    'Write it inside: <vera-otp-input><input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6"></vera-otp-input>.',
  ],
  'otp-input-number': () => [
    'has a type="number" input, which drops leading zeros, steps on the wheel and ignores maxlength, so it is not served.',
    'Use a text input with inputmode="numeric".',
  ],
  'otp-input-no-maxlength': () => [
    'has an input with no maxlength above 0, so nothing says how many boxes there are, and otpcomplete never fires.',
    "Give the input the code's length: maxlength=\"6\".",
  ],
  'otp-input-no-autocomplete': () => [
    'has an input without autocomplete="one-time-code", so a phone does not offer the code from the message.',
    'Add autocomplete="one-time-code" to the input.',
  ],
  'otp-input-unnamed': () => [
    'has an input with no accessible name (its labels, aria-label, aria-labelledby and title give no text), so a screen reader announces only a text field.',
    'Put the input, or the element around it, in a <label> with text.',
  ],
};
