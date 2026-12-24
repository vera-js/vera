---
'@vera-components/format-number': patch
---

A mark on your own `<data>` does what `<vera-format-number>` does around it: `<data value="1234.5" data-vera-format-number data-vera-currency="EUR">1234.50 EUR</data>` with `@vera-components/format-number/plain`, and no core. `<vera-format-number>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
