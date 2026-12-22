---
'@vera-components/select': patch
---

A key that moves to an option out of view shows the whole option. WebKit and Chromium keep a scroll to whole pixels, so the option could stay cut by up to a pixel at the edge of the list.
