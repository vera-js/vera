---
'@vera-components/tabs': patch
---

A screen reader finds the shown panel alone. A closed panel kept `role="tabpanel"` and its tab's name while find-in-page could reach it, so it was an empty tab panel. A rule of yours on `[role="tabpanel"]` now matches the shown panel only; `[data-value]` matches each.
