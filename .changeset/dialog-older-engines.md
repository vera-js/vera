---
"@vera-components/dialog": patch
---

dialog: in an engine whose `<dialog>` fires no `toggle` (before Chromium 132, Firefox 133 and Safari 26, so an iPhone on iOS 18), a dialog opened by its trigger writes the host's `open`, so taking it off closes the dialog; the page behind a modal does not scroll; and `dismiss="none"` holds. The element says `beforetoggle` and `toggle` itself there. A modal of the page's own over a `dismiss="none"` dialog has its Escape.
