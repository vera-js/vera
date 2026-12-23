import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-range>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const rangeSurface = {
  tag: 'vera-range',
  description:
    'Serves the author\'s own <input type="range">, which stays the control and the form participant and works before the script runs; there is no default render. Write two for a slider with two thumbs, the low end first: they share one track, and neither passes the other. Draws the track, the fill (from min, or from an origin; between the thumbs, where there are two), the thumb and the ticks of its <datalist>, across or upright. Keeps a value text the author writes in step, in the language around it and in a unit, which a screen reader then hears too. Follows the user, min, max, step, a form reset and the page\'s restore; a script that writes the value property dispatches input.',
  attributes: [
    { name: 'variant', description: 'brand (default) or neutral: the intent, through tokens. Can be changed at any time.' },
    { name: 'scale', description: "sm, md (default) or lg: the thumb's diameter, in em; the track follows it. Can be changed at any time." },
    { name: 'orientation', description: '"vertical": upright, and up is more. Absent: across. Can be changed at any time.' },
    { name: 'origin', description: "A number on the input's scale: the fill starts there and runs to the thumb, either way. Absent: min. With two thumbs the fill is between them, and this does nothing. Can be changed at any time." },
    {
      name: 'unit',
      description:
        'The value text\'s unit, as Intl.NumberFormat names it ("percent", "degree", "kilometer-per-hour"), written as aria-valuetext too, on each input whose author wrote none. Absent: a plain number, and no aria-valuetext. Can be changed at any time.',
    },
    {
      name: 'data-vera-look',
      description: '"none": drops the look, so the engine\'s own slider shows (and the author styles it); two stay two sliders, and still stop at each other. Copied onto the inputs and the value text unless they have their own. Can be changed at any time.',
    },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'value', description: 'The author\'s own element, optional: its text is kept as the value; with two thumbs, as both ("20–80"). Never created.' }],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-range-size', '--vera-surface'],
} as const satisfies ComponentSurface;
