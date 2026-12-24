---
'@vera-components/menu': patch
---

`@vera-components/menu/structure` registers `<vera-menu>` with no look, for a page that styles it itself, and `@vera-components/menu/menu.css` is the look as a file, for a `<link>`.

With the look off, `data-vera-look="none"`, a submenu is level with the item it opens from; it stood 5px above it, which made room for the look's own padding.
