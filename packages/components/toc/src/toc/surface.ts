import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-toc>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const tocSurface = {
  tag: 'vera-toc',
  description:
    'Links to the headings of a page, yours, with the one being read marked as current: after a jump, at the last short sections and under a fixed header too.',
  attributes: [{ name: 'data-vera-look', description: '"none" drops the look; the current link is still marked. Read by the sheet.' }],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [],
  states: [
    { on: 'the link of the section on show', attribute: 'aria-current', values: ['true'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-radius'],
} as const satisfies ComponentSurface;
