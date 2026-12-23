---
'@vera-components/markdown-editor': patch
---

Typing `<div>` no longer adds `</div>`.

What may break: a page that wants the closing tag gives `autoCloseTags` of `@codemirror/lang-html` in a plugin.
