---
'@verajs/ssr': patch
---

A binding whose attribute name starts with `=` (`<p =x=${v}>`) is refused (`attribute-name-refused`), as the renderer refuses it: before, the server served `=x="v"`, which the browser's parser keeps as an attribute no client can bind. A hole followed by a quote inside a tag (`<p ${k}"x">`) is now refused as a name expression, as the renderer reads it.
