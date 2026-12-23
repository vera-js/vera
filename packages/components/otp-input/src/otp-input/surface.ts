import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-otp-input>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const otpInputSurface = {
  tag: 'vera-otp-input',
  description:
    'One native input of yours for a one-time code, wired in place: a box is drawn behind each character, the active one is lit, a pasted code is cleaned before maxlength cuts it, and an event says when the code is complete.',
  attributes: [
    { name: 'autosubmit', description: 'Present: a completed code submits the form as requestSubmit() does, once per completion, unless otpcomplete was canceled or the form is busy.' },
    { name: 'masked', description: 'Shows a dot for each character, against somebody looking over a shoulder. It is still a text field: a screen reader can read the code out, and it can be copied.' },
    { name: 'data-vera-look', description: '"none" on the host or the input: no look at all, and the behavior stays.' },
  ],
  properties: [],
  events: [
    {
      name: 'otpcomplete',
      detail: '{ value: string }',
      description: 'When an edit first fills the input to its maxlength, and again after it was shorter; bubbling and cancelable. Canceling it stops autosubmit.',
    },
  ],
  methods: [],
  slots: [],
  parts: [{ name: 'reveal', description: 'Yours, inside a masked element: the button that shows the code and hides it again. Write it hidden; the element shows it. Optional.' }],
  states: [],
  markup: [
    { on: 'the input', name: 'aria-invalid', values: ['true'], description: 'Its cells are drawn as ones with an error, as they are for an input the user has left invalid.' },
  ],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-surface'],
} as const satisfies ComponentSurface;
