---
'@vera-components/table': patch
---

`data-stacked` on a table in the scrolling wrapper shows each row as a block, one cell a line under its column's name, where the wrapper is narrower than 30em. The headers that sort stay in a line above the rows. The table's roles are written out, so that it stays a table for a screen reader; no screen reader was tested. Call `syncStacked(table)` after your code adds a table or rows, or changes a header.
