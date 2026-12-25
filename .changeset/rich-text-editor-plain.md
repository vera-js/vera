---
'@vera-components/rich-text-editor': patch
---

A mark on your own box around a `<textarea>` of HTML and its toolbar, `<div data-vera-rich-text-editor>`, does what `<vera-rich-text-editor>` does: `@vera-components/rich-text-editor/plain`, with no core. A button says its command as `data-vera-command="bold"`. The options are the tag's with `data-vera-` before them, `data-vera-prompt`, `data-vera-kept-note` and `data-vera-failed-note` among them, and `ready`, `format`, `setPlugins` and `setUpload` are functions with the box first. Plugins set on the tag after it is in the page and before the live editor loads are now read. `<vera-rich-text-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
