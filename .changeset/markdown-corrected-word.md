---
'@vera-components/markdown-editor': patch
---

With `symbols="never"`, a word that a keyboard corrects away from the caret leaves the caret where it is. With a space already typed behind the word, the caret came to stand before that space, and the next letter with it. With the caret behind the end of a code block, a longer word further up in the text was lost, and signs of the block were written under it.
