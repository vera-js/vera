---
'@vera-components/checkbox': patch
---

A plain `<input type="checkbox" data-vera-checkbox>` is all a checkbox needs: `checkbox.css` is the look, and `@vera-components/checkbox/plain` adds `data-vera-indeterminate`, mixed as an attribute, with no element around the input and no core. `<vera-checkbox>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write in its place.
