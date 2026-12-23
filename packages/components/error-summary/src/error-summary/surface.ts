import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-error-summary]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const errorSummarySurface = {
  description: "GOV.UK's error summary over your own form: when a submit is refused, your container lists a link to each invalid field with its message, and takes focus.",
  attributes: [
    { name: 'data-vera-error-summary', on: 'the container, with a heading and a <ul> or <ol> in it', description: "Marks the container, which you serve hidden. Outside the form, its value is the form's id. Name it by its heading." },
    { name: 'data-vera-look', on: 'the container', values: ['none'], description: 'Drops the look and keeps the behavior.' },
  ],
  functions: [
    { name: 'adopt', description: 'Adopts the look into a shadow root and listens there, once. The document has both from the import.' },
    { name: 'summarize', description: 'Checks a form and shows its summary, or hides it when the form is valid; answers whether it is. For a novalidate form, or a submit a script starts.' },
  ],
  events: [],
  parts: [{ name: 'error', description: "A field's own message, <vera-field>'s or yours, which the field names by aria-describedby or aria-errormessage. Read while it shows, in place of the browser's sentence." }],
  states: [],
  tokens: ['--vera-danger', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
