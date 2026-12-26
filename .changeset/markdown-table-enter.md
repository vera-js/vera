---
'@vera-components/markdown-editor': patch
---

Enter in a cell of a table goes to the cell below, and from the last row to a line of its own under the table. It cut the row in two. At the end of a row's line it is still a line break, for the next row, except with `symbols="never"`. Undo takes the new line back in one step.
