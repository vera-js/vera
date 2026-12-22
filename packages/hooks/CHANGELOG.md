# @verajs/hooks

The hooks were published one package each until they became this one. **From `@vera-hooks/listbox` 0.1.1**, its hook is
`@verajs/hooks/selectable`, and `listbox()` is `selectable()`: named for its behavior, selection, rather than for one
ARIA role it can serve (`role="listbox"` keeps its name). It no longer knows about a combobox trigger: `attach`,
`triggerStamps`, `searchStamps`, `sync`, `handlers.onTriggerClick`, `handlers.onTriggerKeydown` and the `ids` and
`clearable` options left it; `typeahead(character)` and `typingWarm()` joined its instance, one buffer per control. A
host with a trigger keeps its own and is told through two new options: `changed`, called synchronously at every write
that changes what a trigger shows, and `focusTrigger`, called after a close that returns focus.

The packages' own releases, as they were written:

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
