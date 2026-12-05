---
'@vera-components/select': minor
---

Every select's shadow root adopts one shared stylesheet, where each root parsed its own copy of the rules: on Playwright's WebKit (Windows), 200 closed selects mount in 78 ms where they took 205, and Chromium and Firefox are faster too. What it breaks: `VeraSelect.styles` is now `{ cssText, styleSheet }` (the shape `@verajs/styles` takes) instead of a string, so code that read it as a string, such as `VeraSelect.styles.includes(…)`, reads `VeraSelect.styles.cssText` instead. Passing it on to `applyStyles` or a `styles` option works as before.
