# @vera-components/scheduler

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

- 465a679: Words of a form were left out where a field had certain names, with nothing said: a form gives a field named `nodeType` or `childNodes` in place of its own property. The rich text editor holds such a form whole, as your HTML, beside a plugin that reads forms too; a field called `name` or `title` changes nothing. A paste in either editor keeps its words whatever the page's fields and pictures are called: in Firefox and WebKit a picture named `body` had left the paste out. The scheduler reads an event's own words the same way.
- Updated dependencies [2317a7f]
  - @verajs/hooks@0.2.6

## 0.2.3

### Patch Changes

- 327f274: In the month view of `<vera-scheduler>`, a button straight in the element (`previous`, `next`, `today` or one of the page's own) keeps its own size; it was stretched to the calendar's width. Put them in one element, as the README's example now does, to have them side by side.
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.2

### Patch Changes

- 0722fa0: With `movable`, a finger moves an event: hold it for 0.4 seconds, then move it. A finger that moves earlier scrolls the page, as before. `takeDrag` takes a `touchstart` too, for a list outside.
  
  - Near an edge of the screen it scrolls the calendar, and where that ends the page.
  - The held event has `data-vera-lifted`. The browser's own long-press menu, link drag and text selection are stopped while it is held.
  - If you open a menu of your own on an event's `contextmenu`: on a touch screen it is now called when the finger lets go without a move, and no longer while it is down.
  - Until now a long press began the browser's own drag, where it has one.
- 1af655a: `<vera-scheduler>` serves a list that comes after the element, and one that takes another's place. Before, an element that was connected without its list, as where the script is there before the page has been read to the end of the element, stayed without days for good.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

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
