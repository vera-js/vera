---
'@vera-components/markdown-editor': patch
---

With `symbols="never"`, Enter begins a paragraph: it writes the empty line Markdown needs, drawn as a small gap that the caret passes. One line break was one paragraph on a page, though two were seen. Shift+Enter is the single line break. Backspace at a paragraph's start and Delete at its end join the two in one press.
