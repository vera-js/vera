import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-copy-button]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const copyButtonSurface = {
  description: 'A button you write that copies text: its own, or what another element shows. It says how it went, once, and keeps its name and its width.',
  attributes: [
    { name: 'data-vera-copy-button', on: 'the <button>', description: 'Marks the button. Give it type="button" in a form.' },
    { name: 'data-vera-copy', on: 'the button', description: 'The text to copy, where data-vera-copy-from is not there.' },
    { name: 'data-vera-copy-from', on: 'the button', description: "The id of the element to copy: a field's value, else its text as it is seen." },
    { name: 'data-vera-copied-label', on: 'the button', description: 'What is said once it is copied. Default "Copied".' },
    { name: 'data-vera-failed-label', on: 'the button', description: 'What is said when it could not be. Default "Could not copy".' },
    { name: 'aria-disabled', on: 'the button', values: ['true'], description: 'A press copies nothing.' },
    { name: 'data-vera-look', on: 'the button', values: ['none'], description: 'Drops the look. It still copies, and says so.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there for a press, once. The document has both from the import.' }],
  events: [
    { name: 'copying', detail: '{ text: string }', description: 'On the button, bubbling and cancelable, before anything is copied. Write detail.text to copy something else; cancel it to copy nothing.' },
    { name: 'copydone', detail: '{ text: string }', description: 'On the button, bubbling, once the text is copied.' },
    { name: 'copyfail', detail: '{ error: unknown }', description: 'On the button, bubbling, when nothing was copied: no text, or a clipboard that was refused.' },
  ],
  parts: [],
  states: [{ on: 'the button', attribute: 'data-copied', values: ['true', 'false'] }],
  tokens: ['--vera-danger', '--vera-success'],
} as const satisfies AttributeSurface;
