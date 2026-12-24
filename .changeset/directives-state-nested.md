---
'@verajs/directives': patch
---

An object inside `data-vd-state` holds its values with the `expressions` pack wired, as it does without it: after `{ cart: { total: 4 } }`, `data-vd-text="cart.total"` writes 4. It wrote `[object Object]`. A value in it may use the keys declared before it, and two elements with the same `data-vd-state` text no longer share the object.
