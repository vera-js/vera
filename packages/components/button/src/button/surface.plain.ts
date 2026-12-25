import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-button]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const buttonPlainSurface = {
  description: 'A button or a link of your own, drawn by its intent and fill, and a wait on it that keeps its focus and width, refuses every press and submit, and is said once.',
  attributes: [
    { name: 'data-vera-button', on: 'a <button>, an <a href> or an <input type="submit">', values: ['sm', 'md', 'lg'], description: "Marks the button. Its value is the size; without one, the page's own text size (md)." },
    { name: 'data-vera-variant', on: 'the button', values: ['neutral', 'brand', 'danger'], description: 'The intent. Without it, neutral.' },
    { name: 'data-vera-appearance', on: 'the button', values: ['outlined', 'filled', 'plain'], description: 'The fill. Without it, outlined.' },
    { name: 'data-vera-shape', on: 'the button', values: ['square', 'circle'], description: 'Equal sides, for one with only an icon, which still needs a name. Without it the button is as wide as its label.' },
    { name: 'data-vera-wait', on: 'the button', description: 'Under way, and the words said of it: any text; empty or "true" says "Loading". Without it, or with "false", it is not waiting.' },
    { name: 'data-vera-wait-mark', on: 'the button', values: ['none'], description: 'No turning mark, for a label that says itself what is under way. Without it the mark turns over the label.' },
    { name: 'data-vera-done', on: 'the button', description: 'Said as a wait that was said ends: any text. Without it, nothing.' },
    { name: 'data-vera-look', on: 'the button', values: ['none'], description: 'Drops the look; the mark of a wait stays. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [
    { on: 'the button, while it waits', attribute: 'aria-disabled', values: ['true'] },
    { on: 'the button, while it waits', attribute: 'data-vera-speaks', values: ['(present: a spinner in it says nothing)'] },
  ],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-danger', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
