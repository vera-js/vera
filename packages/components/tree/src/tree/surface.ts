import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tree>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const treeSurface = {
  tag: 'vera-tree',
  description:
    "A tree view over the author's own nested lists, wired in place: roles and position attributes on every item, one tab stop moved by the arrows and typing, branches opened and closed by Right, Left and a press, collapsed branches findable by find-in-page, optional single or multiple selection, and lazy branches loaded on request.",
  attributes: [
    {
      name: 'selection',
      description: 'Observed. "single" or "multiple": items are chosen by a press, Enter or Space (Space adds in multiple), and carry aria-selected. Absent: no selection; a link to the current page is aria-current="page".',
    },
    { name: 'loaded-message', description: 'Read when a lazy branch fills. What is announced, {count} replaced by the number of items that arrived. Default "{count} items".' },
    { name: 'data-vera-guides', description: 'Read by the sheet. Present: a guide line down each group.' },
  ],
  properties: [{ name: 'selection', type: 'string | null', description: 'The selection attribute.' }],
  events: [
    { name: 'treetoggle', detail: "{ item: Element, expanded: boolean, reason: 'pointer' | 'keyboard' | 'find' }", description: 'A branch opened or closed, on the host, bubbling.' },
    { name: 'beforetreeselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }", description: 'Before a selection changes, bubbling and cancelable: items is the selection it would make.' },
    { name: 'treeselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }", description: 'After the selection changed, bubbling.' },
    {
      name: 'treeload',
      detail: '{ item: Element }',
      description: 'A lazy branch (its group marked data-vera-lazy and empty) opened, bubbling and cancelable: fill its group with items; until then the item is aria-busy.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'tree', description: 'The author\'s direct child <ul> (or <ol>): role="tree".' },
    { name: 'label', description: 'Each item\'s label: its first child element that is not a list.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-radius', '--vera-accent', '--vera-hover', '--vera-border'],
} as const satisfies ComponentSurface;
