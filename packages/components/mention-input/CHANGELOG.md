# @vera-components/mention-input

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
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.3

### Patch Changes

- 949b8b6: A mark on your own box around a text field and its `<datalist>`, `<div data-vera-mention-input>`, does what `<vera-mention-input>` does: `@vera-components/mention-input/plain`, with no core, and `mention-input.css`. Its options and words are `data-vera-trigger` (on the box, and on a `<datalist>` for one trigger), `data-vera-filter`, `data-vera-count-label` and the rest. `<vera-mention-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.2

### Patch Changes

- 35c5469: Typing stays quick in a text with a very long word in it, such as a pasted `data:` address: only the word at the caret is read at each key.
- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.1

### Patch Changes

- 5113f14: Built again with the shared rules of a list of suggestions in two parts. Nothing changes for a page: the element adopts the same rules in the same order.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- d2f3017: `data-vera-look="none"` on something around a `<vera-combobox>` or a `<vera-mention-input>`, such as a `<vera-dialog>` with its look off, no longer takes their look, nor that of the Markdown editor's `./suggest` menu. Only the attribute on the element or inside it counts. If you relied on one attribute around them, put it on each.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
