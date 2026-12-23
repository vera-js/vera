---
'@vera-components/table': patch
---

A new entry, `@vera-components/table/resize`, resizes columns: import it, write a handle, `<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical">`, in a header and drag it or use its arrow keys. A double click or Enter gives every column back to your CSS. `beforetableresize` can refuse a width, and `tableresize` carries every column's width, to save and serve. A page that does not import the entry carries nothing of it.
