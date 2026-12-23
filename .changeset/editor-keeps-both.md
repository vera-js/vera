---
'@vera-components/markdown-editor': patch
'@vera-components/code-editor': patch
---

A value your script writes on the textarea while the editor has focus is no longer lost at the next letter: the script's text and the typed one are both kept, each an undo step of its own, and `change` is told only for what the person changed. No plugin's filter refuses part of such a value.
