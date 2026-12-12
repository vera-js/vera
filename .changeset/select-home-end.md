---
'@vera-components/select': patch
---

Home and End show the first and last option even when it is already the active one. Scrolled to the end of an open list with nothing chosen, Home made no change to the active row (the first option already was), so the list stayed at the end and the active option was out of view; End after scrolling back to the top was the same.
