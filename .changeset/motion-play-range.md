---
'@verajs/motion': patch
---

`motionHost`, `motionLite` and the server pass take a `play` from 0 to 3600 seconds, as `./kinetics` does. Any other value counts as
not written, so the page's own `play` is used; it was written as it stood, and a negative one is no CSS, so the element had no
motion at all. Development names it (`motion-setting-number`).
