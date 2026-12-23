# @vera-components/tree

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 92d5dc6: A `<dialog>`, or a tree's list, that comes after the element is served. It was looked for once, as the element was set up.
- 65ec0a0: Items move between two items. `movable="between"` lets a drag go before or after an item as well as into a branch, with a line at the place, and Alt with an arrow moves the focused item, or the selected ones, up, down, into the branch above or out. `moveInto(items, branch, before)` takes the item to put them in front of, or `null` for the end, `before` is told in `beforetreemove`, `treemove` and `treedrop`, and `takeDrag`'s `may` is asked with it. `placed-message` says the place. A bare `movable` is as it was.
  
  A button in a label with `tabindex="-1"` and `aria-hidden="true"` is pressed without taking the focus, choosing the item or starting a drag, and what is `aria-hidden` in a label is no part of the name that typing, the filter and the messages use.
- 46b7134: With `@vera-components/tree/form`, a named `<vera-tree selection="checkbox">` is a form field: it submits the value of each checked item that has no items in it, `required` asks for one, and a reset and a restore bring the checks back.
- f9fe3d8: `selection="checkbox"` draws a checkbox on every item of a `<vera-tree>`. A branch is checked, unchecked or mixed as its items are, and a press or Space on it checks everything in it that is not hidden or disabled. Write `aria-checked="true"` on an item or a branch to serve it checked, and hear `beforetreeselect` and `treeselect` as in the other selecting trees.
- 656271b: A branch with nothing in it looks and acts as a leaf: it has no arrow and no `aria-expanded` (it had both), `expand` answers `false` for it, and it is still a place to move items into. With its first item it is an open branch. A lazy branch that has yet to load is as it was, and one that loaded nothing is such a leaf. The file browser's `refresh()` still reads a folder again that had no folder in it.
- 0bded55: Three faults. An `aria-disabled` item could be chosen by a press, a key, a range or Ctrl+A, and one chosen out of sight lost its choice to Ctrl+A. Space held down chose an item on and off in turn, and without `selection` Space or Enter opened and closed a branch in turn; each now does so once. With `@vera-components/tree/form`, a list that came after the element never became a form field, so its choice was not sent.
- e2dd682: With `@vera-components/tree/form`, a `name`, `required`, `selection` or `required-message` given as a property, as JSX gives it, stays after a choice, a reset and a restore. The first choice lost them, so nothing was sent. `required={false}` and a name of `undefined` are none.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
