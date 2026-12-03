import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tree>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const treeSurface = {
  tag: 'vera-tree',
  description:
    "A tree view over the author's own nested lists, wired in place: roles and position attributes on every item, one tab stop moved by the arrows and typing, branches opened and closed by Right, Left and a press, collapsed branches findable by find-in-page, optional single or multiple selection, lazy branches loaded on request, a filter over the items, and renaming in place.",
  attributes: [
    {
      name: 'selection',
      description: 'Observed. "single" or "multiple": items are chosen by a press, Enter or Space (Space adds in multiple), and carry aria-selected. Absent: no selection; a link to the current page is aria-current="page".',
    },
    { name: 'loaded-message', description: 'Read when a lazy branch fills. What is announced, {count} replaced by the number of items that arrived. Default "{count} items".' },
    { name: 'renamable', description: 'Read at the key. Present: F2 on the focused item opens its rename field. rename(item) needs no attribute.' },
    { name: 'rename-label', description: 'Read when a rename opens. The field\'s accessible name, {name} replaced by the item\'s. Default "Rename {name}".' },
    { name: 'rename-empty-message', description: 'Read when a name is refused. Why an empty one is. Default "A name is needed".' },
    { name: 'rename-taken-message', description: 'Read when a name is refused. Why a sibling\'s is, {name} replaced by it. Default "{name} is already taken".' },
    { name: 'rename-undone-message', description: 'Read when the field is left with a refused name. What is announced, {message} replaced by the reason. Default "Not renamed. {message}".' },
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
    { name: 'beforetreerename', detail: '{ item: Element, name: string, previous: string }', description: 'Before a name is written, bubbling and cancelable: canceled, the old label stays and nothing more happens.' },
    { name: 'treerename', detail: '{ item: Element, name: string, previous: string }', description: 'The name was written into the label, bubbling. Not fired where the label\'s one text was gone by then.' },
  ],
  methods: [
    {
      name: 'filter',
      description: 'filter(text): number. Shows the items whose label holds the text, in the tree\'s language and whatever the case, the branches around them, open, and all the items of a branch that matches; answers how many match. An empty text, or none, brings back what was shown and open, and answers 0.',
    },
    { name: 'rename', description: 'rename(item): boolean. Opens a field in the place of a shown item\'s label; answers whether it is open.' },
  ],
  slots: [],
  parts: [
    { name: 'tree', description: 'The author\'s direct child <ul> (or <ol>): role="tree".' },
    { name: 'label', description: 'Each item\'s label: its first child element that is not a list.' },
    { name: 'rename', description: 'The <input> an item holds after its hidden label, while it is renamed.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-radius', '--vera-focus', '--vera-hover', '--vera-border', '--vera-border-control', '--vera-surface', '--vera-fg', '--vera-danger'],
} as const satisfies ComponentSurface;
