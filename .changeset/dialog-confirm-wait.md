---
'@vera-components/dialog': patch
---

`confirm({ …, wait: 800 })`: the confirm button can't be pressed until the question has been on the screen that long, and the first focus is on cancel. Off without it.
