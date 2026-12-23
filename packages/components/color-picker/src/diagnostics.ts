/** **@vera-components/color-picker's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'color-picker-no-field': () => ['has no text field, so there is nothing to pick for.', 'Write one in it: <label>Color <input name="color" value="#3366ff"></label>.'],
  'color-picker-swatch-color': (value) => [`has a swatch whose value is no color: "${value}".`, 'Give the radio button a color as its value: <input type="radio" name="swatch" value="#e11d48">.'],
  'color-picker-swatch-name': (value) => [`has a swatch with no name: ${value}. A screen reader would say only that it is a radio button.`, 'Write its name in words in its <label>: "Rose", not the hex.'],
};
