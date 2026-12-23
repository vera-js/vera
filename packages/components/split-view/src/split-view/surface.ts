import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-split-view>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const splitViewSurface = {
  tag: 'vera-split-view',
  description:
    "Panes of the author's own side by side or stacked, with a bar between each two (the APG window splitter) that resizes them by a drag or by keys, within each pane's own CSS bounds; a pane may collapse.",
  attributes: [
    { name: 'orientation', description: 'Observed. "vertical": the panes stacked. Absent: side by side.' },
    { name: 'sizes', description: 'Observed. One length or share (fr) for each pane: "240px 1fr". Written once for each drag, key or double click that moved a bar. Absent: even shares.' },
    { name: 'disabled', description: 'Observed. Present: no bar moves or takes focus.' },
    { name: 'snap', description: 'Read in a drag. Where a bar is held, from the view\'s start: lengths in px, percentages, repeat(100px).' },
    { name: 'snap-threshold', description: 'Read in a drag. How near that is, in pixels. Default 12.' },
    { name: 'divider-label', description: 'Observed. The name of a bar whose pane has no label and no heading. Default "Resize".' },
  ],
  properties: [
    { name: 'orientation', type: 'string | null', description: 'The orientation attribute.' },
    { name: 'sizes', type: 'string | null', description: 'The sizes attribute.' },
    { name: 'disabled', type: 'string | null', description: 'The disabled attribute.' },
  ],
  events: [
    {
      name: 'splitviewresize',
      detail: "{ sizes: string, collapsed: boolean[], pane: HTMLElement, reason: 'pointer' | 'keyboard' | 'find' }",
      description: 'After a drag, a key, a double click or find-in-page changed the layout, once, on the host, bubbling. pane is the one before the bar.',
    },
    {
      name: 'splitviewresizing',
      detail: "{ sizes: string, collapsed: boolean[], pane: HTMLElement, reason: 'pointer' }",
      description:
        'While a bar is dragged, at most once a frame and only where the sizes changed since the last one, on the host, bubbling. Its detail is what splitviewresize would have then, and it never comes after that one. A drag put back (Escape) sends a last one with the sizes it went back to.',
    },
  ],
  methods: [],
  slots: [],
  parts: [{ name: 'divider', description: 'The bar between two panes: the author\'s own, or one the element puts there. role="separator".' }],
  states: [
    { on: 'divider', attribute: 'aria-orientation', values: ['vertical', 'horizontal'] },
    { on: 'divider, with disabled on the element', attribute: 'aria-disabled', values: ['true'] },
  ],
  markup: [
    { on: 'a pane', name: 'data-vera-collapsible', description: 'The pane can be collapsed; its value is what is left of it, in px, em or rem.' },
    { on: 'a pane', name: 'data-vera-collapsed', description: 'The pane is collapsed: the state, yours to write too.' },
    { on: 'a divider of your own', name: 'aria-disabled', values: ['true'], description: 'That bar does not move.' },
  ],
  customStates: [],
  tokens: ['--vera-border', '--vera-focus'],
} as const satisfies ComponentSurface;
