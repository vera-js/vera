---
'@vera-components/mention-input': patch
---

A mark on your own box around a text field and its `<datalist>`, `<div data-vera-mention-input>`, does what `<vera-mention-input>` does: `@vera-components/mention-input/plain`, with no core, and `mention-input.css`. Its options and words are `data-vera-trigger` (on the box, and on a `<datalist>` for one trigger), `data-vera-filter`, `data-vera-count-label` and the rest. `<vera-mention-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
