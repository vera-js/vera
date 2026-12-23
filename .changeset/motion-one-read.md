---
'@verajs/motion': patch
---

With `./kinetics` wired, a plain element's keyframes are read once to tell whose it is, not twice; with `./keyframes` too, twice and not three times.
