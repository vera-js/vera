---
'@verajs/renderer': patch
---

Development says when two values stand in a tag with nothing between them (`<p ${a}${b}>`): the second has no place in the parsed tag and is ignored. Put a space between them.
