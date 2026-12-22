---
'@verajs/ssr': patch
---

The server refuses attribute names it cannot place, as the renderer refuses them. A binding whose name starts with `=` (`<p =x=${v}>`) is refused (`attribute-name-refused`): before, the server served `=x="v"`, which the browser's parser keeps as an attribute no client can bind. A hole inside a name that holds a quote is now refused as a name expression, as every hole in a name is: `<p ="${v}">`, `<p ='${v}'>` and `<p a"${v}">`, which the server used to serve with the value dropped, and `<p ${k}"x">`.
