---
'@vera-components/tree': patch
---

`tree.mayMove` gets a fourth argument, `reason`: `'pointer'` for a drag and its drop, `'keyboard'` for Ctrl+V and Alt with an arrow, as `beforetreemove` names it. A move refused by a key fires no event, so a page that shows why it refused can now tell a key from a drag, which asks at every place it comes to. A function with three arguments goes on as it is.
