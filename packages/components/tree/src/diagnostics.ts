/** **@vera-components/tree's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it. Each is said
 * once per element.
 */
export const PROSE: Record<string, Prose> = {
  'tree-tag-goes': () => [
    'does nothing that a mark on your own list does not, and goes away in the next minor version.',
    `Import '@vera-components/tree/plain' ('/plain-form' beside it for a form), link tree.css, and write <ul data-vera-tree aria-label="Files"> with no element around it. Its options and words are the attributes with data-vera- before them, an item's data-value is data-vera-value, and filter, rename, expand, moveInto and takeDrag are functions of that import.`,
  ],
  'tree-no-list': () => [
    'is no <ul> or <ol>, and has none as a direct child, so there is no tree to wire: the lists are the ones you wrote.',
    'Mark your own list, <ul data-vera-tree>, or put it directly inside, one <li> per item, a nested <ul> per branch.',
  ],
  'tree-no-label': () => [
    'has no aria-label or aria-labelledby, so a screen reader announces an unnamed tree.',
    'Give it an aria-label, such as aria-label="Files".',
  ],
  'tree-item-no-label': () => [
    'has an item with no label element, so the item has no name of its own and typing cannot reach it.',
    'Start each <li> with its label: a <span>, or an <a href> for a link, before any nested list.',
  ],
  'tree-button-label': () => [
    'has an item labeled by a <button>, which nests a control inside the focusable item, and screen readers announce it twice or not at all.',
    'Use a <span> (the item itself takes Enter and Space), or an <a href> for a link.',
  ],
  'tree-value-from-text': (by: string) => [
    `has a name, and submits an item with no ${by} by its label's text, so a rename, a translation or an edited label changes what the server receives.`,
    `Give each item the value to submit as ${by}, such as <li ${by}="docs">.`,
  ],
  'tree-value-twice': (value: string, by: string) => [
    `has a name, and two items with the value "${value}": a form reset and a restore find items by value, so both are chosen together, and the server cannot tell them apart.`,
    `Give each item of a form tree its own ${by}: the form submits values, not items.`,
  ],
  'tree-form-too-late': () => [
    'was already defined by @vera-components/tree when @vera-components/tree/form loaded, so no tree on this page is a form field and none submits.',
    'Import @vera-components/tree/form before the plain entry, or instead of it.',
  ],
  'tree-may-move': () => [
    'has a mayMove that is no function, so it refuses nothing and every place can be moved to.',
    'Set a function that answers whether the items may go there: tree.mayMove = (to, before, items) => to !== archive, or allowMoves(list, may) for a list of yours.',
  ],
  'tree-is-open': () => [
    'has an isOpen that threw for a folder, or is no function: a folder it has no answer for starts as it would without it. The error is beside this line, the first one only.',
    'Set a function that answers whether the folder starts open, and undefined for one it knows nothing of: tree.isOpen = (item) => wasOpen.has(item.id).',
  ],
  'tree-rename-label': () => [
    'was asked to rename an item whose label has no text, or text in more than one place, so there is no one text a new name could be put in.',
    'Write the name in one piece inside the label; an icon beside it is an <svg> or carries aria-hidden="true".',
  ],
};
