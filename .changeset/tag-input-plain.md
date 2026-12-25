---
'@vera-components/tag-input': patch
---

A mark on your own fieldset, `<fieldset data-vera-tag-input>`, does what `<vera-tag-input>` does around it: `@vera-components/tag-input/plain`, with no core, and `tag-input.css`. Its options have `data-vera-` before them: `data-vera-max`, `data-vera-separators`, `data-vera-duplicates`, `data-vera-required`, and each word. `<vera-tag-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.

If a rule of yours names `[data-vera-tag-input="tag"]`, write `[data-vera-tag-input-part="tag"]` in its place, and `data-vera-tag-input` for `data-vera-tag-input-host`: the page's own fieldset now has that name.
