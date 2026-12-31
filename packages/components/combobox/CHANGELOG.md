# @vera-components/combobox

## 0.2.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.3

### Patch Changes

- 361e4af: `data-vera-part="box"` on a box of yours around the input: the list is placed under that box and is as wide at least. Before, only the input itself or a `<vera-input>` around it was looked at, so a border drawn around an icon and the input had its list under the input alone.
- 92622f6: **The first Down or Up in a list goes to the row that is the field's own text**, where there is one: a field that holds "9:30 AM" starts at 9:30 and not at the first time of the day. The next press moves on from it. Before, the list was scrolled to that row and the arrow still went to the first. Once something is typed the arrows start from the input, as before.
- 76787f5: A mark on your own box around an `<input list>` and its `<datalist>`, `<div data-vera-combobox>`, does what `<vera-combobox>` does: `@vera-components/combobox/plain`, with no core, and `combobox.css`. Its options and words are `data-vera-filter`, `data-vera-strict`, `data-vera-auto-highlight`, `data-vera-complete-inline`, `data-vera-start-at`, `data-vera-count-label` and the rest, and a row of your own has `data-vera-value`. `<vera-combobox>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- 7d71c85: The README shows how to save a value once where a page listens to both `comboboxselect` and the input's own `change`, which each come for a chosen value.
- d4e29ee: `start-at="9:00 AM"`: where the list of an empty field starts. It opens scrolled to the row of that value and the first arrow goes there. Nothing is chosen by it, and a field with a text starts at its own row.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.2

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/combobox/structure` registers `<vera-combobox>` with no look, for a page that styles it itself, and `@vera-components/combobox/combobox.css` is the look as a file, for a `<link>`.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 0b6a66b: A list that opens with the input's own text among its values is scrolled to that row. The row is not active, so Enter keeps the text and Down goes to the first row, as before.
- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- d2f3017: `data-vera-look="none"` on something around a `<vera-combobox>` or a `<vera-mention-input>`, such as a `<vera-dialog>` with its look off, no longer takes their look, nor that of the Markdown editor's `./suggest` menu. Only the attribute on the element or inside it counts. If you relied on one attribute around them, put it on each.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 4385ebb: `complete-inline`: after a letter typed at the end of the text, the rest of the first suggestion that starts with it is added and selected, so the next letter replaces it. Enter, Tab and leaving the input keep it; Escape and Backspace drop it.
- fd96342: Groups: an `<optgroup label>` in the datalist is a named group with a heading in the list. A group with no match is not shown, and a heading is no row: the arrows go past it and it is not counted.
- b89f488: `strict`, in Firefox: after a refused submit, a choice from the list left the browser's message up over it, and a press on the rows under the message did nothing. The field is now valid as the choice is made, so the message goes.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
