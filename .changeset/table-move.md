---
'@vera-components/table': patch
'@vera-components/data-grid': patch
---

A new entry, `@vera-components/table/move`, puts columns in another order: import it and write `data-movable` on the headers that may move, then drag one, or press Shift and an arrow with the focus in it. The cells move in every row, a screen reader hears where the column went (`data-moved-message`), and a column without the attribute stays where it is. `beforetablecolumnmove` can refuse a move or let a framework do it, and `tablecolumnmove` says it is done. It works in `<vera-data-grid>` too, where an open edit now stays over its cell when its column or row moves. A page that does not import the entry carries nothing of it.
