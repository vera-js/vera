---
'@vera-components/kbd': patch
---

A mark on your own `<kbd>` does what `<vera-kbd>` does: `<kbd data-vera-kbd data-vera-keys="Mod+K">Ctrl+K</kbd>` with `@vera-components/kbd/plain` and `kbd.css`, and no core. A single key, `<kbd data-vera-kbd>Esc</kbd>`, needs `kbd.css` alone. `<vera-kbd>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
