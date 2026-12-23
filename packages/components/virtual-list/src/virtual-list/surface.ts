import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-virtual-list>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const virtualListSurface = {
  tag: 'vera-virtual-list',
  description: 'A long list that renders only the rows near what is seen: your page renders them, the element says which.',
  attributes: [
    { name: 'count', description: 'How many rows there are in all.' },
    { name: 'estimate', description: "A row's height in pixels until it is measured. Default 40." },
    { name: 'orientation', description: 'horizontal: the rows go across, right to left too, and the host scrolls sideways. Otherwise down.' },
    { name: 'columns', description: 'A grid down the page: how many items to a line, each a share of the width. Lines are measured by their first item. Default 1.' },
    { name: 'overscan', description: 'How many rows more are rendered at each side of what is seen; half as many behind a scroll. Default 4.' },
  ],
  properties: [{ name: 'range', description: 'Read only: { start, end, keep }, as the last virtualrange said.', type: '{ start: number; end: number; keep: number }' }],
  events: [
    {
      name: 'virtualrange',
      description: 'Render the rows from start up to, and without, end, and the one at keep (-1: none), which has focus and is out of view. Does not bubble.',
      detail: '{ start: number; end: number; keep: number }',
    },
  ],
  methods: [
    { name: 'scrollToIndex', description: "Brings a row to the view's start, its center or its end: scrollToIndex(index, { block }). Default start." },
    { name: 'splice', description: 'Rows went and came: splice(at, removed, added). What is seen stays in view, and count is written.' },
  ],
  slots: [],
  parts: [],
  states: [],
  markup: [
    { on: 'a row, an <li>', name: 'data-index', description: 'Which row of all it is, from 0.' },
  ],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
