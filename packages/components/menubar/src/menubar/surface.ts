import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-menubar>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const menubarSurface = {
  tag: 'vera-menubar',
  description:
    'A row of menus for an application, over the menus you have: one Tab stop, the arrows along the bar and across open menus, and hover that switches only while one is open.',
  attributes: [{ name: 'data-vera-look', description: '"none" drops the look of the bar and its items; the menus keep their own. Read by the sheet.' }],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [],
  states: [],
  markup: [
    { on: 'an item', name: 'aria-disabled', values: ['true'], description: 'The item takes focus and opens nothing. A disabled one is passed over.' },
  ],
  customStates: [],
  tokens: ['--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies ComponentSurface;
