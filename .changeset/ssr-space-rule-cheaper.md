---
'@verajs/ssr': patch
---

Reading a tag's attributes costs less where they have no value (`disabled required`): the rule that any run of whitespace may stand before an attribute's `=` no longer looks ahead at the end of each name. What is served is the same.
