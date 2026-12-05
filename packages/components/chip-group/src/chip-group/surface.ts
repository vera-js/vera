import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-chip-group>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is
 * generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added
 * to the element is added here in the same change, and renaming one is a breaking change.
 */
export const chipGroupSurface = {
  tag: 'vera-chip-group',
  description:
    "The author's own chips made one tab stop, wired in place: role=\"toolbar\"; the arrows, Home and End move between each chip's remove button or checkbox, Up and Down across the lines of a wrapping row; Delete and Backspace click a remove button; and when the chip that had focus goes, focus goes to the one now in its place.",
  attributes: [{ name: 'data-vera-look', description: '"none" on the host: no look.' }],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [],
  states: [],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
