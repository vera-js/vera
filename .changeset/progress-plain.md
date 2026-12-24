---
'@vera-components/progress': patch
---

A plain `<progress data-vera-progress>` with `progress.css` is all a bar needs. `@vera-components/progress/plain` adds a ring, a buffer, a value text by its id and one word at the end, by marks on it, with no element around it and no core. `<vera-progress>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write in its place.
