---
'@verajs/motion': patch
---

`renderHostMotion` writes a declaration only where its name is a CSS property's and its value closes what it opens, as a browser takes one and as `renderMotion` does. Any other is left out of the served sheet, and development names it (`motion-invalid-css`). A `when` whose string holds a brace (`[data-x="{"]`) is served; it threw.
