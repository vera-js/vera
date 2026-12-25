---
'@vera-components/tabs': patch
---

In development, `<vera-tabs>` counts its tabs and panels a task after it connects, so panels the page draws right after their tabs no longer bring the `tabs-count-mismatch` warning. A page that really lacks a panel is still told.
