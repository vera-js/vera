---
'@vera-components/dialog': patch
---

`@vera-components/dialog/plain` gives your own `<dialog data-vera-dialog>` what `<vera-dialog>` does, with no element around it and no core: the platform's `commandfor` and `closedby`, `data-vera-open` to open it by an attribute, drawers by `data-vera-placement`, the page's lock, its name, focus back, a handle to drag. Nothing is set up for a dialog that is closed. `@vera-components/dialog/plain-ask` asks at each try to leave. `<vera-dialog>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write in its place.
