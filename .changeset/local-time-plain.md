---
'@vera-components/local-time': patch
---

A mark on your own `<time>` does what `<vera-local-time>` does around it: `<time datetime="2026-12-02T10:00:00Z" data-vera-local-time data-vera-date-style="long" data-vera-time-style="short">December 2, 2026, 10:00 UTC</time>` with `@vera-components/local-time/plain`, and no core. `<vera-local-time>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
