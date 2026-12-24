# @vera-components/date-picker

## 0.2.1

### Patch Changes

- 7b17a9f: `@vera-components/date-picker/structure` registers `<vera-date-picker>` with no look, for a page that styles it itself, and `@vera-components/date-picker/date-picker.css` is the look as a file, for a `<link>`.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 2d37504: `data-vera-look="none"` on something around a `<vera-date-picker>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element or inside it counts. If you relied on one attribute around it, put it on the element.
- Updated dependencies [a2b41b1]
  - @vera-components/calendar@0.2.0

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 9545364: Two date inputs are a range, and an `<input type="datetime-local">` is served too; in a range of those on one day, an end earlier than the start is raised to it. `clear-label` makes a button that empties the input, and a button of yours with the `preset` part writes the days in its value.
