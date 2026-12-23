---
'@vera-components/markdown-editor': patch
---

`symbols="never"`: the Markdown signs are out of sight at the caret too. Keys take out what is seen, bold goes on over a space and over Enter, and no sign is left alone in the text. Its rules are an entry of their own, `./unseen`, loaded only where it is asked for. Of several spaces after a heading's `#` one is out of sight, not all.
