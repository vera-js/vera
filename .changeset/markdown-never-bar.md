---
'@vera-components/markdown-editor': patch
---

With `symbols="never"`, a `|` typed in a cell of a table, or pasted there with no line break, is a letter there, written `\|`. It ended the cell, and the last one of the row was lost to a page.
