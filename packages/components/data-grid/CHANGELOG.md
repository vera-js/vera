# @vera-components/data-grid

## 0.2.5

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.4

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.3

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.2

### Patch Changes

- c39c1f6: The type `DataGridCancelDetail` is an interface now, and no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. Its members are the same.
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.1

### Patch Changes

- c983bd3: A mark on your own table, `<table data-vera-data-grid>`, does what `<vera-data-grid>` does around it: `@vera-components/data-grid/plain`, and `/plain-filter` with the rows filtered as one types, with no core, and `data-grid.css`, new. With a search field or a "nothing found" beside the table, the mark goes on an element of your own around them. `<vera-data-grid>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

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

- b602ca2: A new entry, `@vera-components/data-grid/filter`, imported in place of the plain one, filters the rows as one types in a field of yours: `<input type="search" data-vera-part="search">` anywhere in the element, or in a header for its column alone. It looks for each word, capitals and accents aside. Detail rows go with their row, what you marked `data-vera-part="empty"` shows when nothing is found, the count is said once typing rests (`count-label`, `empty-label`), and `gridfilter` tells it. The plain entry carries nothing of it.
- 373560b: Columns are resized in a grid by the handle of `@vera-components/table/resize`. The header cell has the focus, so the arrows go on through the cells; Enter or F2 goes in to the handle, where they change the width, and Escape goes back.
- 41267f6: A new entry, `@vera-components/table/move`, puts columns in another order: import it and write `data-movable` on the headers that may move, then drag one, or press Shift and an arrow with the focus in it. The cells move in every row, a screen reader hears where the column went (`data-moved-message`), and a column without the attribute stays where it is. `beforetablecolumnmove` can refuse a move or let a framework do it, and `tablecolumnmove` says it is done. It works in `<vera-data-grid>` too, where an open edit now stays over its cell when its column or row moves. A page that does not import the entry carries nothing of it.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
