---
'@vera-components/menu': patch
'@vera-components/notification-center': patch
'@vera-components/popover': patch
---

In a shadow root the focus goes back to the button, or to what had it before, when the popover closes with the focus inside. Chromium gives it back in a document and loses it in a shadow root, at Escape and at every other close.
