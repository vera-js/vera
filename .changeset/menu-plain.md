---
'@vera-components/menu': patch
---

A mark on your own popover does what `<vera-menu>` does around it: `<button popovertarget="actions" aria-haspopup="menu">` and `<div id="actions" popover data-vera-menu>` with `@vera-components/menu/plain` and `menu.css`, and no core. `data-vera-context-menu="actions"` on any number of elements makes it their context menu: `beforemenuopen`, new, comes before it shows, and it and `menuaction` say in `detail.target` which was pressed. `show(menu, focus, at)` opens it from a script. The tag has the event and the detail too, and in both, items put in while the menu is open are served, and the focus of one that was replaced goes to the menu. `<vera-menu>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
