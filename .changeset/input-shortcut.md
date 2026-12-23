---
'@vera-components/input': patch
---

`shortcut="/"` (or `"Mod+K"`) on `<vera-input>` moves focus to the input at that key, never while somebody types elsewhere and never where the input can take no focus. A `<kbd data-vera-part="shortcut" hidden>` of yours inside it shows the key. The README has a recipe for a new password's strength, from your page's own check.
