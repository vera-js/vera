---
'@verajs/jsx': patch
---

The compiler warns of `value={x}` with `onChange` alone on a field one types in (`jsx-late-change`): `onChange` comes as the field is left, so any render before that replaces what is being typed. Use `onInput`, or `.value={x}` to read the field when it is left.
