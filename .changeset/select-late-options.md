---
'@vera-components/select': patch
---

`<vera-select>` reads options that come into it after it is in the page, as those drawn with it: the value, `selected`, groups and what a reset goes back to. A choice made before they came is kept. Setting `.options` still wins, and with `light` it is the way to give later ones: development says so. A `selected` added to the markup later chooses its option while nobody has chosen, as in a native select, and a select given them that way first watches nothing.
