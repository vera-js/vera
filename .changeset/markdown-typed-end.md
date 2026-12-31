---
'@vera-components/markdown-editor': patch
---

Fixed, with `symbols="never"`: the end of a code block typed by hand came twice, since the editor writes it too since 0.2.5, and the one left over made code of all that stood below it. A typed end takes the place of the one that is there. Update if you use 0.2.5.
