# @verajs/hooks

## 0.2.2

### Patch Changes

- a59ffd9: anchor: with `size: 'match'`, a layer whose length is not a whole number of pixels no longer grows by itself while it is open (a combobox's list became wider than its field, by the second). Its least length is the target's own, so it follows a target that becomes smaller too.
  
  **A layer that was wide for its content becomes narrower when that content goes**, never under its target: a combobox's list as typing leaves out its widest rows. It kept the widest length it had had.
  
  In a scaled block a layer is placed without the error of a rounded length.
- 6da21c6: tooltip: the focus that a closing popover gives back to a trigger opens its tooltip once the close is over; Chromium threw "Invalid to show a popover during another show operation" to the page, and it stayed closed. menu, roving-focus: a closed menu with no item to reach is no longer warned of; it is said as it opens.

## 0.2.1

### Patch Changes

- 9c5c506: `rovingFocus`: a group whose items are all disabled when it is read, as in a disabled `<fieldset>`, can be entered with Tab as soon as one is enabled. Before, no item had a tab stop until the next `refresh()`.

## 0.2.0

### Minor Changes

- **`@verajs/hooks/listbox` is `@verajs/hooks/selectable`**, and `listbox()` is `selectable()`: named for its behavior, selection, rather than for one ARIA role it can serve (`role="listbox"` keeps its name). The old entry is gone, with no alias: import the new one, and on a CDN page map it to `dist/vera-hooks-selectable.min.js` (it still imports `@verajs/hooks/light-dismiss`, and nothing new). The hook no longer knows about a combobox trigger: `attach`, `triggerStamps`, `searchStamps`, `sync`, `handlers.onTriggerClick`, `handlers.onTriggerKeydown` and the `ids` and `clearable` options left it; `typeahead(character)` and `typingWarm()` joined its instance, one buffer per control. A host with a trigger keeps its own and is told through two new options: `changed`, called synchronously at every write that changes what a trigger shows, and `focusTrigger`, called after a close that returns focus. The other entries keep their names.

## 0.1.0

The first release as one package, an entry per hook.

The hooks were published one package each until they became this one. Those releases, as they were written:

## @vera-hooks/listbox

### 0.1.1

#### Patch Changes

- 94bfec5: A disabled listbox picks and activates nothing, by key or by press. Keys that are part of an input method's composition pick, create and remove nothing. Picking the option already chosen in a single listbox is no change: it closes the list and commits nothing, as a native select says nothing for it. ArrowUp opens a closed list. Home and End in a search line move its text cursor instead of the active row.
- Updated dependencies [94bfec5]
  - @vera-hooks/light-dismiss@0.1.1

## @vera-hooks/light-dismiss

### 0.1.1

#### Patch Changes

- 94bfec5: Without `CloseWatcher`, an Escape pressed while text is being composed (an input method), or the key that ends the composition, is left to the input method and no longer dismisses.
