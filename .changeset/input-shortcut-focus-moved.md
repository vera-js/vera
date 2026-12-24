---
'@vera-components/input': patch
---

`shortcut` leaves a key alone where a listener before it has moved the focus to a field for that key. A closed `<vera-select>` with a search line does so with a letter, and an input with `shortcut="s"` took the "s".
