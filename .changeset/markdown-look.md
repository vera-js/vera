---
'@vera-components/markdown-editor': patch
---

The Markdown editor has a small look for bold, italic, strikethrough, headings and code, which had none until a page styled them. It is in `@layer vera`, so your own rules win, and `data-vera-look="none"` leaves it out.
