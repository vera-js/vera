---
'@verajs/renderer': patch
---

A binding whose attribute name starts with `=` (`<p =x=${v}>`) is refused in both builds (`attribute-name-refused`), where its value used to be dropped with no word: the HTML parser accepts such a name and no browser can set it. Written after a static attribute (`<p title="t" =x=${v}>`), it used to put the renderer's internal marker into the page as an attribute value. A name holding a quote (`<p a"b=${v}>`) is now read as the parser reads it and binds its value, as `@verajs/lite` does. In development, a hole inside such a name (`<p a"${v}">`, `<p ="${v}">`, `<p ='${v}'>`) is refused as a name expression, as the server refuses it; production drops it, as it drops every hole in a name.
