# @vera-components/toolbar

## 0.2.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.3

### Patch Changes

- 602ecd2: A toggle shows whether it is on. A filled `<vera-button>` with `aria-pressed="false"` is soft now, and has its full color at `"true"`; it looked the same both ways. An outlined or plain one gets a light tint and a full edge while it is on. One with `role="radio"` shows `aria-checked` so too. In a button group a pressed button of the page's own gets a tint and an edge of `--vera-accent`, where it had no look, and in a `<vera-toolbar>` too, with a checked radio, where it had the pale `--vera-hover`. The color of its words stays the page's. A `<vera-button>` in a toolbar keeps its own look.
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.2

### Patch Changes

- 4c20d7a: `@vera-components/toolbar/structure` registers `<vera-toolbar>` with no look, for a page that styles it itself, and `@vera-components/toolbar/toolbar.css` is the look as a file, for a `<link>`.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.1

### Patch Changes

- a8e4c8b: In forced colors (a high contrast theme) the text of a pressed button and a chosen radio can be read in Chrome. The browser put a plate of the page's background behind it, and in some themes that is the color of the text.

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
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 1d7c415: A More button: write `<button type="button" data-vera-part="more" hidden>More</button>` last in a `<vera-toolbar>` and the toolbar stays one row, the controls that do not fit hidden where they stand and out of the Tab order and the arrow keys. A press shows them all, and another press or Escape closes it. Without the button the row wraps, as before.
- 69d478b: When the control Tab enters on is removed from the page, another takes its place: before, Tab could no longer enter the toolbar. A control added later is no Tab stop of its own.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
