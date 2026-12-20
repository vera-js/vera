---
'@verajs/static': patch
'@verajs/lite': patch
---

A value in an attribute whose name starts with `=` (tag soup such as `<p =x=${value}>`) is now refused with a code,
`static-hole` in static and `tier-hole-position` in lite, as other unplaceable holes are. Until now every browser
threw an uncoded `InvalidCharacterError` there: browsers do not accept such a name back through `setAttribute`.
