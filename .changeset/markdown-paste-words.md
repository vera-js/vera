---
'@vera-components/markdown-editor': patch
---

`./paste` keeps the words that stand in a list beside its items, and a table's caption, which it lost. It leaves out what a code block has that nobody sees (a script, a style, a drawing) and buttons everywhere, keeps the words of a nested table's cells apart, and takes an emoji that a page draws as a picture as the emoji.

With `symbols="never"` a task has its checkbox, as it has without.
