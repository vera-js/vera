---
'@vera-components/code-editor': patch
---

A mark on your own box around a `<textarea>`, `<div data-vera-code-editor>`, does what `<vera-code-editor>` does: `@vera-components/code-editor/plain`, with no core. Its options are `data-vera-tab-indents`, `data-vera-no-line-numbers`, `data-vera-folding`, `data-vera-wrap` and `data-vera-load`, and what were the tag's methods and its `plugins` are functions with the box first: `ready`, `setPlugins`, `setProblems`, `select`, `selectionOf`, `reveal`, `receive`. `<vera-code-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
