---
'@vera-components/relative-time': patch
---

A mark on your own `<time>` does what `<vera-relative-time>` does around it: `<time datetime="2026-12-02T10:00:00Z" data-vera-relative-time>December 2, 2026</time>` with `@vera-components/relative-time/plain`, and no core. `<vera-relative-time>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
