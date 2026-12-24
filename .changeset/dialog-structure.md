---
'@vera-components/dialog': patch
---

`@vera-components/dialog/structure` registers `<vera-dialog>` with no look, for a page that styles it itself, and `@vera-components/dialog/dialog.css` is the look as a file, for a `<link>`.

`data-vera-look="none"` on a drawer now drops its slide too, so a page's own fade is seen as it closes. If you turned the look off and gave the drawer a transition of `translate` to have the slide, write its `translate` for `:not([open])` as well.
