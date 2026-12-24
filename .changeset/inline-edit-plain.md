---
'@vera-components/inline-edit': patch
---

A mark on your own `<input>` or `<textarea>`, `data-vera-inline-edit`, does what `<vera-inline-edit>` does around it: `inline-edit.css` draws it as text with no script, and `@vera-components/inline-edit/plain`, with no core, saves it on Enter or as it is left, puts it back with Escape, and sends `inlineeditsave` from it. A save and a cancel button name the field in `aria-controls`, and so may any other: the focus in one is still in the field. `<vera-inline-edit>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
