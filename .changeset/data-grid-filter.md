---
'@vera-components/data-grid': patch
---

A new entry, `@vera-components/data-grid/filter`, imported in place of the plain one, filters the rows as one types in a field of yours: `<input type="search" data-vera-part="search">` anywhere in the element, or in a header for its column alone. It looks for each word, capitals and accents aside. Detail rows go with their row, what you marked `data-vera-part="empty"` shows when nothing is found, the count is said once typing rests (`count-label`, `empty-label`), and `gridfilter` tells it. The plain entry carries nothing of it.
