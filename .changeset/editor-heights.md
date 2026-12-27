---
'@verajs/field-editor': patch
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

`@codemirror/view` is 6.44.5 or newer. With an older one the editor could keep a wrong height for a line with something hidden in it, such as a row of a table that is typed in as one, and a press then put the caret in the row beside it.
