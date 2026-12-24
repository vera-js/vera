---
'@vera-components/menu': patch
'@vera-components/menubar': patch
---

An open menu no longer makes other popovers slow. With a rule like `body:has(dialog:modal)` on the page, the menu's own rule for the button of an open menu could make Chrome restyle the whole page each time any popover opened or closed, a tooltip too.

The button has `data-vera-expanded` while its menu is open. If you style it with `:has(> [slot="menu"]:popover-open)`, use `[slot="trigger"][data-vera-expanded]` instead. `<vera-menubar>` reads the same mark, so take the two versions together: with an older `@vera-components/menu` the open item in the bar has no fill.
