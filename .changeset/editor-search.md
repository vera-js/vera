---
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

Find and replace: the new `./search` entry gives a plugin CodeMirror's search panel in the shared look, and `openSearch(editor)` opens it from a button. `@codemirror/search` is an optional peer, needed only by that entry.
