---
'@vera-components/radio-group': patch
---

A segmented `<vera-radio-group>` that nobody is using no longer makes Chrome lay the page out again when a script writes a custom property on the root and reads a style. There its pill slides while the pointer is over the group or the focus is in it. A choice your code makes while it is not in use moves the pill at once.
