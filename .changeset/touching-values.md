---
'@verajs/renderer': patch
---

Development says when two values stand in a tag with nothing between them (`<p ${a}${b}>`): the second has no place in the parsed tag, so the browser ignores it, where a server writes a spread there. Put a space between them.
