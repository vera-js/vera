import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-otp-input]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const otpInputPlainSurface = {
  description: 'Your own one-time code field: one text field drawn as a cell for each character.',
  attributes: [
    { name: 'data-vera-otp-input', on: 'an <input maxlength>', description: 'Marks the field. It only has to be there.' },
    { name: 'data-vera-autosubmit', on: 'the field', description: 'Its form is sent once the code is complete. It only has to be there; "false" is as if it were not. Without it the user sends it.' },
    { name: 'data-vera-masked', on: 'the field', description: 'A dot for each character. It only has to be there; "false" is as if it were not. Without it the code is seen.' },
    { name: 'data-vera-look', on: 'the field', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'otpcomplete', detail: '{ value: string }', description: 'When an edit first fills the input to its maxlength, and again after it was shorter; bubbling and cancelable. Canceling it stops autosubmit.' },
  ],
  parts: [
    { name: 'reveal', description: "Your button, with the field's id in aria-controls: shows the code and hides it again." },
  ],
  states: [
    { on: 'the field, while its code is shown', attribute: 'data-vera-otp-shown', values: [''] },
    { on: 'the reveal button', attribute: 'aria-pressed', values: ['true', 'false'] },
  ],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-surface'],
} as const satisfies AttributeSurface;
