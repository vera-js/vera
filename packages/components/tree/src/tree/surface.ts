import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tree>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const treeSurface = {
  tag: 'vera-tree',
  description:
    "A tree view over the author's own nested lists, wired in place: roles and position attributes on every item, one tab stop moved by the arrows and typing, branches opened and closed by Right, Left and a press, collapsed branches findable by find-in-page, optional single or multiple selection or a checkbox on every item, lazy branches loaded on request, a filter over the items, renaming in place, and moving items into a branch, or between two items, by a drag, by keys or by a call.",
  attributes: [
    {
      name: 'selection',
      description: '"single" or "multiple": items are chosen by a press, Enter or Space (Space adds in multiple), and carry aria-selected. "checkbox": every item has a checkbox and carries aria-checked, and a branch is checked, unchecked or mixed as its items are. Absent: no selection; a link to the current page is aria-current="page".',
    },
    { name: 'name', description: "The field's name, with the ./form entry only: a selecting tree submits one entry under it per chosen item, in document order, each its data-value, else its label's text. With checkboxes a branch is sent by its items, and by itself only where it is empty or not loaded." },
    { name: 'required', description: 'Observed, with the ./form entry only. Present: nothing chosen blocks the submission (valueMissing).' },
    { name: 'required-message', description: 'Observed, with the ./form entry only. The message then. Default "Choose an item".' },
    { name: 'loaded-message', description: 'Read when a lazy branch fills. What is announced, {count} replaced by the number of items that arrived. Default "{count} items".' },
    { name: 'renamable', description: 'Read at the key. Present: F2 on the focused item opens its rename field. rename(item) needs no attribute.' },
    { name: 'rename-label', description: 'Read when a rename opens. The field\'s accessible name, {name} replaced by the item\'s. Default "Rename {name}".' },
    { name: 'rename-empty-message', description: 'Read when a name is refused. Why an empty one is. Default "A name is needed".' },
    { name: 'rename-taken-message', description: 'Read when a name is refused. Why a sibling\'s is, {name} replaced by it. Default "{name} is already taken".' },
    { name: 'rename-undone-message', description: 'Read when the field is left with a refused name. What is announced, {message} replaced by the reason. Default "Not renamed. {message}".' },
    { name: 'movable', description: 'Observed. Present: items are dragged into a branch, and cut and put down with Ctrl+X and Ctrl+V (Cmd on a Mac). "between": they are dragged between two items as well, and Alt with an arrow moves the focused item, or the selected ones, up, down, into the branch above or out. moveInto needs no attribute.' },
    { name: 'accepts-files', description: 'Observed. Present: files dropped on the tree are told by treefiles, with the branch they were dropped on.' },
    { name: 'moved-message', description: 'Read at a move to the end of a branch. What is announced, {count} and {place} replaced. Default "{count} moved to {place}".' },
    { name: 'placed-message', description: 'Read at a move to a place among other items. What is announced, {count}, {place}, {position} (of the first one moved) and {total} replaced. Default "{count} moved to {place}, {position} of {total}".' },
    { name: 'cut-message', description: 'Read at Ctrl+X. What is announced, {count} replaced. Default "{count} to move".' },
    { name: 'unmoved-message', description: 'Read when a put down is refused or Escape ends it. What is announced. Default "Not moved".' },
    { name: 'data-vera-guides', description: 'Read by the sheet. Present: a guide line down each group.' },
  ],
  properties: [
    { name: 'selection', type: 'string | null', description: 'The selection attribute.' },
    { name: 'movable', type: 'string | null', description: 'The movable attribute.' },
    { name: 'acceptsFiles', type: 'string | null', description: 'The accepts-files attribute.' },
    { name: 'mayMove', type: '((to: Element | null, before: Element | null, items: Element[], reason: \'pointer\' | \'keyboard\') => boolean) | null | undefined', description: 'Yours: whether a person may move `items` into the branch `to` (null: the top level), in front of `before` (null: at the end), by a drag (`reason` is "pointer"), Ctrl+V or Alt with an arrow ("keyboard"). Asked before beforetreemove; absent, wherever they can go. moveInto does not ask it.' },
    { name: 'isOpen', type: '((item: Element) => boolean | null | undefined) | null | undefined', description: 'Yours: whether a folder with no aria-expanded starts open. Asked once for each, before it is first drawn; undefined, or no function: as it would be. A lazy one that starts open fires treeload. No treetoggle is fired for it.' },
    { name: 'name', type: 'string | null', description: "With the ./form entry only. The field's name; null or undefined: it submits nothing." },
    { name: 'required', type: 'string | boolean | null', description: 'With the ./form entry only. The required attribute; false, null or undefined: not required.' },
    { name: 'requiredMessage', type: 'string | null', description: 'With the ./form entry only. The required-message attribute.' },
  ],
  events: [
    { name: 'treetoggle', detail: "{ item: Element, expanded: boolean, reason: 'pointer' | 'keyboard' | 'find' | 'script' }", description: 'A branch opened or closed, on the host, bubbling.' },
    { name: 'beforetreeselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard', kind: 'one' | 'toggle' | 'range' | 'all', from: Element | null }", description: 'Before a selection or a check changes, bubbling and cancelable: items is what would be chosen, kind what was asked for, and from where a range began, null for the other kinds. With checkboxes that is every checked item with no items in it, so a branch only where it is empty or not loaded.' },
    { name: 'treeselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard', kind: 'one' | 'toggle' | 'range' | 'all', from: Element | null }", description: 'The selection or the checks changed, bubbling: items is what is chosen now, as in beforetreeselect.' },
    {
      name: 'treeload',
      detail: '{ item: Element }',
      description: 'A lazy branch (its group marked data-vera-lazy and empty) opened, bubbling and cancelable: fill its group with items; until then the item is aria-busy.',
    },
    { name: 'beforetreerename', detail: '{ item: Element, name: string, previous: string }', description: 'Before a name is written, bubbling and cancelable: canceled, the old label stays and nothing more happens.' },
    { name: 'treerenameend', detail: "{ item: Element, name: string | null, reason: 'written' | 'kept' | 'undone' | 'refused' | 'canceled' | 'cut' }", description: 'A rename that opened is over, bubbling, once for each. name is what the item was left with, the old name too; null where the element kept nothing. undone is Escape, refused a name that cannot be, canceled your own cancel, cut an item or the element that went.' },
    { name: 'treedrop', detail: '{ data: unknown, to: Element | null, before: Element | null }', description: 'A drag given to takeDrag was dropped on the branch `to` (null: the top level), in front of its item `before` (null: at the end), bubbling. Nothing is moved.' },
    { name: 'treefiles', detail: '{ files: File[], entries: FileSystemEntry[], to: Element | null }', description: 'Files were dropped on the branch `to` (null: the top level), bubbling. Nothing is uploaded or added.' },
    { name: 'beforetreemove', detail: "{ items: Element[], to: Element | null, before: Element | null, reason: 'pointer' | 'keyboard' | 'script' }", description: 'Before items move into the branch `to` (null: the top level), in front of its item `before` (null: to the end), bubbling and cancelable: canceled, nothing moves.' },
    { name: 'treemove', detail: "{ items: Element[], to: Element | null, before: Element | null, reason: 'pointer' | 'keyboard' | 'script' }", description: 'The items moved, bubbling. Moved into a lazy branch that is not loaded, they left the page.' },
    { name: 'treerename', detail: '{ item: Element, name: string, previous: string }', description: 'The name was written into the label, bubbling. Not fired where the label\'s one text was gone by then.' },
  ],
  methods: [
    {
      name: 'filter',
      description: 'filter(text): number. Shows the items whose label holds the text, in the tree\'s language and whatever the case, the branches around them, open, and all the items of a branch that matches; answers how many match. An empty text, or none, brings back what was shown and open, and answers 0.',
    },
    { name: 'expand', description: 'expand(item, open = true): boolean. Opens or closes a branch, and fires treetoggle where that changed it; answers whether it is as asked. False for an item with nothing in its list, which has nothing to open. Opening an empty lazy branch fires treeload.' },
    { name: 'moveInto', description: 'moveInto(items, to, before?): boolean. Moves items into the branch `to`, or to the top level for null, in front of `before`, an item directly in it, or to its end for null; with no `before`, to its end, and one that is in it already stays; answers whether they moved. Not into themselves, nor where the order would be the same.' },
    { name: 'takeDrag', description: 'takeDrag(event, data, may?): boolean. Called in the dragstart of a node outside the tree: the drag marks and opens branches as the tree\'s own does, and its drop fires treedrop. may(to, before) answers whether a branch may take it, at that place. False without movable, and for a drag that began in the tree.' },
    { name: 'rename', description: 'rename(item): boolean. Opens a field in the place of a shown item\'s label; answers whether it is open.' },
  ],
  slots: [],
  parts: [
    { name: 'tree', description: 'The author\'s direct child <ul> (or <ol>): role="tree".' },
    { name: 'label', description: 'Each item\'s label: its first child element that is not a list.' },
    { name: 'rename', description: 'The <input> an item holds after its hidden label, while it is renamed.' },
  ],
  states: [
    { on: 'an item, your <li>', attribute: 'data-vera-cut', values: ['(present from Ctrl+X until it is put down)'] },
    { on: 'an item, your <li>', attribute: 'data-vera-dragging', values: ['(present on each item being dragged, from just after its drag starts to its end)'] },
    { on: 'an item, your <li>, or the tree', attribute: 'data-vera-drop', values: ['(empty while a drag would go into it)', 'before', 'after'] },
    { on: 'an item with a branch, your <li>', attribute: 'aria-expanded', values: ['true', 'false'] },
    { on: 'an item, your <li>, with selection', attribute: 'aria-selected', values: ['true', 'false'] },
    { on: 'the item whose link is this page', attribute: 'aria-current', values: ['page'] },
    { on: 'rename', attribute: 'aria-invalid', values: ['true'] },
  ],
  markup: [
    { on: 'an item, or a branch around it', name: 'aria-disabled', values: ['true'], description: 'The arrow keys reach it, and it cannot be chosen.' },
  ],
  customStates: [],
  tokens: ['--vera-radius', '--vera-focus', '--vera-hover', '--vera-border', '--vera-border-control', '--vera-surface', '--vera-fg', '--vera-danger', '--vera-accent', '--vera-accent-fg'],
} as const satisfies ComponentSurface;
