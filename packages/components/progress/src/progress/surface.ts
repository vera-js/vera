import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-progress>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const progressSurface = {
  tag: 'vera-progress',
  description:
    "Serves the author's own <progress>, which stays the accessible control and works before the script runs; there is no default render. Draws it as a bar or a ring, by variant and scale, with an indeterminate look when it has no value. Keeps a value text the author writes in step with it, in the language around it, and says one completion message, only when asked. Follows value and max written as attributes or as properties.",
  attributes: [
    { name: 'buffer', description: 'How much is ready ahead of the value (loaded media, a buffered stream), in the bar\'s own units: a lighter fill behind the value. Not announced; a bar only. Followed.' },
    { name: 'shape', description: '"circle": a ring. Absent: a bar. Followed.' },
    {
      name: 'variant',
      description: 'brand (default), neutral or danger: the intent, through tokens. danger is also cut by stripes, so it is never color alone; say what failed in text. Followed.',
    },
    { name: 'scale', description: "sm, md (default) or lg: the bar's thickness or the ring's diameter, in em. Followed." },
    {
      name: 'unit',
      description:
        'The value text\'s unit, as Intl.NumberFormat names it ("megabyte", "second", "kilometer-per-hour"): the text is the value in it. Absent: a whole percentage of max, rounded down. Followed.',
    },
    {
      name: 'done-label',
      description: 'Said once by a screen reader when the bar, seen incomplete, reaches its max. Absent: nothing is ever said. Read at that moment.',
    },
    {
      name: 'data-vera-look',
      description: '"none": drops the look, so the engine\'s own bar shows (and the author styles it). Copied onto the bar and the value text unless they have their own. Followed.',
    },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'value', description: "The author's own element, optional: its text is kept as the value, and empty while indeterminate. Never created." }],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-progress-size', '--vera-surface'],
} as const satisfies ComponentSurface;
