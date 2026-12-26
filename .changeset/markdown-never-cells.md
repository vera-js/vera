---
'@vera-components/markdown-editor': patch
---

With `symbols="never"` a table is typed in as a table, by a new entry that is loaded where the text has one: `@vera-components/markdown-editor/cells`. With no bundler, map it beside `./unseen`; without it a table shows its signs where the caret is in it, as before. Where the text has a table the editor waits for that entry before it opens, 300 ms at most, so the page under it does not move. With `tab-indents`, Tab in the last cell writes a new row.
