---
'@verajs/hooks': patch
---

`rovingFocus`: a group whose items are all disabled when it is read, as in a disabled `<fieldset>`, can be entered with Tab as soon as one is enabled. Before, no item had a tab stop until the next `refresh()`.
