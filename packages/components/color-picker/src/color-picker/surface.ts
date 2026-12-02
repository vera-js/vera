import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-color-picker>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const colorPickerSurface = {
  tag: "vera-color-picker",
  description: "A color, typed or picked: your text field, and an area, a hue and an alpha slider that write one CSS color into it.",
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
