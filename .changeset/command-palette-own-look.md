---
'@vera-components/command-palette': patch
---

`data-vera-look="none"` on something around a `<vera-command-palette>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element, or on a part for that part, does. If you relied on one attribute around it, put it on the element.
