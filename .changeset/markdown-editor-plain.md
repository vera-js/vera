---
'@vera-components/markdown-editor': patch
---

A mark on your own box around a `<textarea>` and its buttons, `<div data-vera-markdown-editor>`, does what `<vera-markdown-editor>` does: `@vera-components/markdown-editor/plain`, with no core. A button says its command as `data-vera-command="bold"`, the options and words are the tag's with `data-vera-` before them, and what were the tag's methods and its `plugins` are functions with the box first: `ready`, `setPlugins`, `format`, `insert`, `commands`, `select`, `selectionOf`, `reveal`, `receive`. `<vera-markdown-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
