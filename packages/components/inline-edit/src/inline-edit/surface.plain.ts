import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-inline-edit]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const inlineEditPlainSurface = {
  description: 'Your own field, drawn as text until it is edited: Enter or leaving it saves, Escape puts back what was saved.',
  attributes: [
    { name: 'data-vera-inline-edit', on: 'an <input> or a <textarea>', description: 'Marks the field. It only has to be there.' },
    { name: 'data-vera-save-on-blur', on: 'the field', values: ['false'], description: 'Leaving it saves nothing. Without it, leaving it saves.' },
    { name: 'data-vera-saving-label', on: 'the field', description: 'What is said while a save waits: any text. Without it, "Saving".' },
    { name: 'data-vera-saved-label', on: 'the field', description: 'What is said once saved: any text. Without it, "Saved".' },
    { name: 'data-vera-failed-label', on: 'the field', description: 'What is said when the promise rejects: any text. Without it, "Not saved".' },
    { name: 'data-vera-look', on: 'the field', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'inlineeditsave', detail: '{ value: string; previous: string; waitUntil: (saved: Promise<unknown>) => void }', description: 'Bubbling and cancelable, when a changed and valid value is to be saved. Canceled, the text stays and is not saved. waitUntil counts only during the event.' },
  ],
  parts: [
    { name: 'save', description: "Your button, with the field's id in aria-controls: saves." },
    { name: 'cancel', description: "Your button, with the field's id in aria-controls: puts the last saved value back." },
  ],
  states: [
    { on: 'the field, while a save waits', attribute: 'data-vera-saving', values: [''] },
    { on: 'the field, while a save waits', attribute: 'aria-busy', values: ['true'] },
    { on: 'the field, after a save that failed', attribute: 'data-vera-failed', values: [''] },
  ],
  tokens: ['--vera-border-control', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
