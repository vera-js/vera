# @vera-components/signature-pad

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 176c419: A `name` given as a property, as JSX gives it, names the form entry. The drawing was not sent.
- 3e5a099: Redo: write `<button type="button" data-vera-part="redo" hidden>Redo</button>` beside your undo button and it puts back the strokes undone, one at a time, until the drawing changes another way. Ctrl or Cmd+Shift+Z and Ctrl or Cmd+Y on the buttons do the same.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
