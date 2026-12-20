---
'@verajs/renderer': patch
---

A binding whose attribute name starts with `=` (`<p =x=${v}>`, `<p ="${v}">`) is refused in both builds (`attribute-name-refused`), where its value used to be dropped with no word: the HTML parser accepts such a name and no browser can set it. A name holding a quote (`<p a"b=${v}>`) is now read as the parser reads it and binds its value, as `@verajs/lite` does.
