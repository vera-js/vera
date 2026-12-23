# @vera-components/data-grid

## 0.1.1

### Patch Changes

- b602ca2: A new entry, `@vera-components/data-grid/filter`, imported in place of the plain one, filters the rows as one types in a field of yours: `<input type="search" data-vera-part="search">` anywhere in the element, or in a header for its column alone. It looks for each word, capitals and accents aside. Detail rows go with their row, what you marked `data-vera-part="empty"` shows when nothing is found, the count is said once typing rests (`count-label`, `empty-label`), and `gridfilter` tells it. The plain entry carries nothing of it.
- 373560b: Columns are resized in a grid by the handle of `@vera-components/table/resize`. The header cell has the focus, so the arrows go on through the cells; Enter or F2 goes in to the handle, where they change the width, and Escape goes back.
- 41267f6: A new entry, `@vera-components/table/move`, puts columns in another order: import it and write `data-movable` on the headers that may move, then drag one, or press Shift and an arrow with the focus in it. The cells move in every row, a screen reader hears where the column went (`data-moved-message`), and a column without the attribute stays where it is. `beforetablecolumnmove` can refuse a move or let a framework do it, and `tablecolumnmove` says it is done. It works in `<vera-data-grid>` too, where an open edit now stays over its cell when its column or row moves. A page that does not import the entry carries nothing of it.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
