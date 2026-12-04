/** **@vera-components/signature-pad's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'signature-pad-no-field': () => [
    'holds no text field, so who cannot draw, or has no script, has no way to sign.',
    'Write <label>Type your full name <input name="signed-by" autocomplete="name"></label> in it.',
  ],
  'signature-pad-nothing-drawn': () => [
    'was given a signature with nothing drawn, so there is no picture to make.',
    'Check the value first, or give the element required-drawing and check :invalid.',
  ],
  'signature-pad-no-file': () => [
    'got no file of that type from the engine: it cannot write the type, or the picture is too large for it.',
    'Ask for image/png or image/jpeg, with a width.',
  ],
  'signature-pad-required-drawing': () => [
    'requires a drawing, which nobody can make from a keyboard (WCAG 2.1.1).',
    'Take required-drawing off, or offer another way to sign beside this one.',
  ],
};
