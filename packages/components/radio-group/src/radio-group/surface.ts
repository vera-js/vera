import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-radio-group>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const radioGroupSurface = {
  tag: 'vera-radio-group',
  description:
    "Your own <fieldset> of radios, wired in place: they stay the form participants, and with no script they are a working group. Adds arrow keys that wrap and follow the writing direction on every engine, Home and End, the radiogroup role with its required and invalid state, a read-only state, an optional clear, and segmented, button, card and rating looks.",
  attributes: [
    { name: 'appearance', description: 'Read by the look. "segmented" (a pill on the chosen one), "button", "card" or "rating" (stars, filled up to the chosen one, each label\'s text kept for a screen reader). Absent: the engine\'s own radio in the accent.' },
    { name: 'orientation', description: 'Read by the look. "vertical": one under the other. Every arrow key works either way, as the platform\'s do.' },
    {
      name: 'readonly',
      description:
        "Read at each press. Present: the choice cannot change, focus still moves, and the value is still submitted. A script's radio.click() is refused too; radio.checked is not. The fieldset is aria-readonly meanwhile; say it in text too, since how each screen reader says it was not tested.",
    },
    { name: 'deselect', description: 'Read at each press. Present: a press or Space on the chosen radio clears the group, firing input and change once. Ignored while a radio is required.' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'title', description: "Yours, in a radio's label: the radio's accessible name, so a description beside it is not part of the name." },
    { name: 'description', description: "Yours, in a radio's label: the radio's accessible description." },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radio-group-glyph', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
