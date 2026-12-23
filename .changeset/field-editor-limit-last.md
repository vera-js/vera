---
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

The textarea's `maxlength` counts what an edit came to, after the CodeMirror extensions of a plugin that rewrite edits: before, such a rewrite could pass it.
