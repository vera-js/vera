/** **@vera-components/color-picker's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'color-picker-tag-goes': () => [
    'does nothing that a mark on your own <div> around the field does not, and goes away in the next minor version.',
    `Import '@vera-components/color-picker/plain', link color-picker.css, and write <div data-vera-color-picker> in its place. Its options are data-vera-format, data-vera-alpha and data-vera-space, with '@vera-components/color-picker/plain-oklch', and its words data-vera-hue-text and the rest.`,
  ],
  'color-picker-no-field': () => ['has no text field, so there is nothing to pick for.', 'Write one in it: <label>Color <input name="color" value="#3366ff"></label>.'],
  'color-picker-no-oklch': (name, entry, instead) => [`asks for ${name}="oklch", which this entry does not have, so the area counts in saturation and brightness.`, `Import '@vera-components/color-picker${entry}' in place of '@vera-components/color-picker${instead}'.`],
  'color-picker-oklch-too-late': () => ["was registered without OKLCH by '@vera-components/color-picker' before '@vera-components/color-picker/oklch' was imported, so space=\"oklch\" does nothing.", "Import '@vera-components/color-picker/oklch' first, or alone."],
  'color-picker-swatch-color': (value) => [`has a swatch whose value is no color: "${value}".`, 'Give the radio button a color as its value: <input type="radio" name="swatch" value="#e11d48">.'],
  'color-picker-swatch-name': (value) => [`has a swatch with no name: ${value}. A screen reader would say only that it is a radio button.`, 'Write its name in words in its <label>: "Rose", not the hex.'],
};
