---
'@vera-components/otp-input': patch
---

A full code no longer scrolls its digits 1px off their boxes in WebKit on macOS (measured in Playwright's WebKit; Safari itself was not). WebKit there keeps 2px for the caret past the last character, inside the field's content box; the look now keeps that room inside the content box, taken from the end padding, so the field's outer width is unchanged on every engine.
