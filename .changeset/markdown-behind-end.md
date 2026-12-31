---
'@vera-components/markdown-editor': patch
---

With `symbols="never"`, a letter typed behind the end of a code block begins a paragraph under the block. It became part of that line, so the block had no end and all that stood below it was code.
