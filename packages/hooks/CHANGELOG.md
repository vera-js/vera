# @verajs/hooks

## 0.2.6

### Patch Changes

- 2317a7f: New: `@verajs/hooks/focus-handoff`, for a list that someone works through. When the row with the focus leaves, the focus goes on to the same control of the next row, or to a place you name when none is left, and `onLeave` tells how many there are. A held key acts on one row, and focus a person took elsewhere stays there.

## 0.2.5

### Patch Changes

- 882e35f: The README of `light-dismiss` says that it holds one region at a time: in a browser without `CloseWatcher` one Escape closes two that are open at once.

## 0.2.4

### Patch Changes

- debc3a5: `sortable` takes a host that is itself one of its lists: with an item picked up by a press, a press on another row is its place there too.
- 982c5bf: A spinner in a pending `<vera-button>` that has a `pending-label` says nothing: the button does, and both were said. One with no label there is no longer warned about in development (`spinner-silent`).
  
  `@verajs/hooks/announce`: `want` says nothing inside an element with `data-vera-speaks`, as inside one with `aria-busy="true"`, and `underBusy` answers true there. Write it on any element that says its wait itself. The button writes it on its control.

## 0.2.3

### Patch Changes

- 2a03ee9: light-dismiss: the Escape that closes an open region no longer goes on to the page in an engine with `CloseWatcher`. A form that closes on Escape closed together with a `<vera-select>`'s list open in it. The key stops at the element, on its way up: what is inside still hears it.
- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.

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
