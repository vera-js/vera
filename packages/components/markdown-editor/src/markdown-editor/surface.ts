import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-markdown-editor>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const markdownEditorSurface = {
  tag: "vera-markdown-editor",
  description: "a Markdown editor over the textarea you write: formatting buttons, keys, list continuation and paste, with the textarea still the form's",
  attributes: [],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'root', description: 'The element\'s one rendered part.' }],
  states: [],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
