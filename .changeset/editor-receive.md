---
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

`receive(text, { from, undo })` puts in a whole text from outside beside what was typed since the text it was made from. Where the person changed the same line it writes nothing and answers where. A value your script writes on the textarea is compared line by line too, so what is typed between two lines it changed stays there.
