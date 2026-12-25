---
'@vera-components/listbox': patch
---

A mark on your own list, `<ul data-vera-listbox>` or `<ol>`, does what `<vera-listbox>` does around it: `@vera-components/listbox/plain`, with no core, and `listbox.css`. `checkValidity(list)` and `reportValidity(list)` are functions of that import. A submit that a required list blocks shows its message in a line after the list, since the browser can show none on a hidden checkbox. `<vera-listbox>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
