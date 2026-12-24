---
'@vera-components/command-palette': patch
---

A `<vera-command-palette>` in a `popover` works as it does in a `<dialog>`: a menu with a text field at a button. It serves the nearest of the two around it. Its button, `showPopover()`, `show()` or the `shortcut` opens it with an empty text and focus in the field, and a command closes it before its click.

One in a `popover` that is itself in a `<dialog>` served that dialog before, and serves the popover now.
