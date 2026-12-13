# @verajs/hooks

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
