# @vera-components/split-view

## 0.2.7

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.4

### Patch Changes

- 6b27252: README examples: the panels are `<div>`s and not a second `<main>`, and the icon's sprite example has its sprite.

## 0.2.3

### Patch Changes

- d10d601: The dividers between panes that come into `<vera-split-view>` later have their `aria-valuenow`, `aria-valuemin` and `aria-valuemax` from the start, as those drawn with it. They had none until they were focused or moved.

## 0.2.2

### Patch Changes

- 27f6adb: `@vera-components/split-view/structure` registers `<vera-split-view>` with no look, for a page that styles it itself, and `@vera-components/split-view/split-view.css` is the look as a file, for a `<link>`.
  
  A bar that is off no longer shows the pointer of a bar that can be moved, with `data-vera-look="none"` too.

## 0.2.1

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.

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

## 0.1.1

### Patch Changes

- 341284b: `splitviewresizing` fires while a bar is dragged, at most once a frame and only when the sizes changed, with the detail `splitviewresize` has at the end: a canvas or a chart can follow the drag. A page that replaces the panes during a drag gets its new bars at once: before, the view stayed as in a drag.
