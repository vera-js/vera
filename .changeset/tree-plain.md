---
'@vera-components/tree': patch
---

A mark on your own nested list, `<ul data-vera-tree>` or `<ol>`, does what `<vera-tree>` does around it: `@vera-components/tree/plain`, with no core, and `tree.css`, new. The methods are functions of that import, with the list first: `filter`, `rename`, `expand`, `moveInto`, `takeDrag`, and `allowMoves` for `mayMove`. `@vera-components/tree/plain-form` beside it makes a list with `data-vera-name` a field of its form. `<vera-tree>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
