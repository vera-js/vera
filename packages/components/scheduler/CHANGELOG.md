# @vera-components/scheduler

## 0.2.1

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
- ad07fcd: `month-only` shows a month without the days of its neighbors: the first day stands under its weekday, and the places before it and after the last are empty.
  
  Home and End stay in the days on show, in a view of your own too: where its rows are no whole weeks they could turn the page.
- a33a37a: `data-vera-picked` on a picked event says where it stands among picked ones next to each other in its day: `start`, `middle`, `end`, or `start end` for one alone. A rule for `[data-vera-picked]` goes on matching.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- 9fca7cc: A row that a view of yours puts between two days stays there when an event is added. The empty days before it were moved behind it.
- e31646a: In WebKit an item of a tree, or an event of a scheduler that is no link, can be dragged right after another drag. The first press after a drag comes there as a `pointermove`, not a `pointerdown`, so every second drag did not begin.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- ceaf9eb: A date and a number formatter are no longer made twice as a scheduler connects.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
