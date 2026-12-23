---
'@vera-components/notification-center': patch
---

`data-vera-look="none"` on something around a `<vera-notification-center>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element or inside it counts. If you relied on one attribute around it, put it on the element.
