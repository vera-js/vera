---
'@verajs/motion': patch
---

`renderHostMotion` serves a motion only where each declaration's name is a CSS property's and its value closes what it opens, and its `when` closes what it opens. Any other motion is left to the client whole: it counts as skipped, development names the text (`motion-invalid-css`, `motion-setting-selector`), and the element shows its own CSS until the script runs. A `when` whose string holds a brace (`[data-x="{"]`) is served; it threw.
