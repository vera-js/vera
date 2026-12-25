---
'@vera-components/color-picker': patch
---

A mark on your own box around a text field, `<div data-vera-color-picker>`, does what `<vera-color-picker>` does: `@vera-components/color-picker/plain`, with no core, and `color-picker.css`. Its options and words are `data-vera-format`, `data-vera-alpha`, `data-vera-space` (with `@vera-components/color-picker/plain-oklch` in its place), `data-vera-hue-text` and the rest. `<vera-color-picker>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
