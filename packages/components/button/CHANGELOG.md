# @vera-components/button

## 0.2.2

### Patch Changes

- 3e3b82a: A size you write on your own control, `<button data-vera-button="sm">`, stays when the `<vera-button>` around it has no `scale`: it was emptied.
- 57ebeb1: A button in a row too narrow for it keeps its icon and its words: it had a least width, and any least width lets a flex row squeeze a button under its content, so the icon went to nothing and the words ran into the next button. It is at least 24 CSS px wide by its padding now, which is 11px where it was less, in text under 12.6px. `shape="square"` and `"circle"` keep their size as before.

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/button/structure` registers `<vera-button>` with no look, for a page that styles it itself, and `@vera-components/button/button.css` is the look as a file, for a `<link>`.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- c56c17d: With `data-vera-look="none"` the mark of a pending button stands over the button. It stood in the middle of the page, or of the nearest box with a `position`.
- 809a22f: `<vera-button pending-mark="none">` draws no pending mark and leaves the label in sight, for a label that says itself what is under way. The press is refused, the focus stays and the wait is said as before.
- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2
