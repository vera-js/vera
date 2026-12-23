---
'@vera-components/combobox': patch
'@vera-components/mention-input': patch
'@vera-components/markdown-editor': patch
---

`data-vera-look="none"` on something around a `<vera-combobox>` or a `<vera-mention-input>`, such as a `<vera-dialog>` with its look off, no longer takes their look, nor that of the Markdown editor's `./suggest` menu. Only the attribute on the element or inside it counts. If you relied on one attribute around them, put it on each.
