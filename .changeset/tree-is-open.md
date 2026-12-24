---
'@vera-components/tree': patch
---

`tree.isOpen = (item) => boolean` answers whether a folder starts open, such as from what was open the last time. It is asked once for each folder with no `aria-expanded`, before it is first drawn. A lazy folder it opens fires `treeload`.
