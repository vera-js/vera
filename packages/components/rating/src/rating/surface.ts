import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-rating>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const ratingSurface = {
  tag: "vera-rating",
  description: "Shows a rating as stars beside the author's own words: <vera-rating value=\"3.7\" max=\"5\">3.7 out of 5</vera-rating>. The words stay the content, so a screen reader and a page with no script have them; the stars are decoration, filled to the value. Choosing a rating is <vera-radio-group appearance=\"rating\">.",
  attributes: [
    { name: 'value', description: 'The rating, 0 to max, drawn to a tenth of a star and held to that range. Missing or not a number: every star is empty. Followed.' },
    { name: 'max', description: 'The highest rating, and how many stars: at most 20 are drawn, with the value scaled to them. Absent: 5. Followed.' },
    { name: 'data-vera-look', description: '"none": no look, so nothing shows but your words.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'stars', description: 'The stars: rendered, aria-hidden, and before your words whatever the order.' }],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-fg-muted', '--vera-rating-glyph', '--vera-surface'],
} as const satisfies ComponentSurface;
