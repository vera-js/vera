---
'@verajs/directives': patch
---

A camelCase key in `data-vd-style` (`backgroundColor`) sets nothing, in the browser and on the server, since a style key
is a CSS property name as `setProperty` takes it (`'background-color'`). Development now warns, naming the key and its
dashed spelling (`style-camel-key`); production is unchanged.
