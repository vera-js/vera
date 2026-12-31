# @vera-components/table

## 0.1.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.1.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- ac5f8c9: New: `./kit`, `<vera-table>` around your table as one readable file with its CSS in `static styles`, and `./behavior`, what the table does with no look. The kit file needs `@verajs/core` and `@verajs/styles`, optional peers; the entries of before need nothing new.

## 0.1.4

### Patch Changes

- bea8bd5: The options have `data-vera-` before their name: `data-vera-zebra`, `-density`, `-borders`, `-sticky`, `-stacked`, `-sort` and `-moved-message` on the table, `-numeric` and `-movable` on a header, `-numeric` and `-sort-value` on a cell, `-value-text` on a resize handle. A stacked cell's column name is `data-vera-cell-label` (before: `data-label`). The name before is still read, until the next minor version, and development names the new one.
- 228154f: The check, the sort triangles and the reveal button's dot are shapes, no longer characters. The select's buttons say `×` and the table's open row has a dash, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.1.3

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.1.2

### Patch Changes

- a2b41b1: The table's CSS is put in the cascade layer `vera` by the code that every component now shares. It was in that layer before, so nothing changes for your own CSS.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 8161cc1: The package ships its public names as data, `components.json`: attributes with their words, functions, events, parts, states, tokens and entries, for a tool to read. `package.json` names it at `vera.surface`.
- 3b609e6: A row can open to show its details: write `<button type="button" data-vera-part="expand">` in the row, and the `<tr data-vera-part="detail">` right after it is shown and hidden by a press. `beforetableexpand` can stop it, `tableexpand` follows it, and `expand(row, open)` does it from a script. A page that links `table.css` shows a closed row where scripting is off.
- 41267f6: A new entry, `@vera-components/table/move`, puts columns in another order: import it and write `data-movable` on the headers that may move, then drag one, or press Shift and an arrow with the focus in it. The cells move in every row, a screen reader hears where the column went (`data-moved-message`), and a column without the attribute stays where it is. `beforetablecolumnmove` can refuse a move or let a framework do it, and `tablecolumnmove` says it is done. It works in `<vera-data-grid>` too, where an open edit now stays over its cell when its column or row moves. A page that does not import the entry carries nothing of it.
- b45ae67: A new entry, `@vera-components/table/resize`, resizes columns: import it, write a handle, `<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical">`, in a header and drag it or use its arrow keys. A double click or Enter gives every column back to your CSS. `beforetableresize` can refuse a width, and `tableresize` carries every column's width, to save and serve. A page that does not import the entry carries nothing of it.
- 461431e: `data-stacked` on a table in the scrolling wrapper shows each row as a block, one cell a line under its column's name, where the wrapper is narrower than 30em. The headers that sort stay in a line above the rows. The table's roles are written out, so that it stays a table for a screen reader; no screen reader was tested. Call `syncStacked(table)` after your code adds a table or rows, or changes a header.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
