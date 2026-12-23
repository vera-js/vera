---
'@vera-components/tabs': patch
'@vera-components/virtual-list': patch
---

A panel, or a list whose rows hold controls, takes focus itself when Tab would stop on none of them: a disabled control or one with `tabindex="-1"` no longer counts.
