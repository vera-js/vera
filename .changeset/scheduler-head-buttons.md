---
'@vera-components/scheduler': patch
---

In the month view of `<vera-scheduler>`, a button straight in the element (`previous`, `next`, `today` or one of the page's own) keeps its own size; it was stretched to the calendar's width. Put them in one element, as the README's example now does, to have them side by side.
