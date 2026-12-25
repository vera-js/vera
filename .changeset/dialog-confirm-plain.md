---
'@vera-components/dialog': patch
---

`confirm()` asks with a plain `<dialog data-vera-dialog>` on a page that imports `@vera-components/dialog/plain` and links `dialog.css`, so it needs neither `<vera-dialog>` nor core. A page that has only the tag has its question as before.
