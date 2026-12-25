---
'@vera-components/menu': patch
---

A menu that the component opens (the context menu's press or key, an arrow on the trigger, `show()`) takes the focus at once. It took it a moment later, at the popover's `toggle`, so a key pressed in between went to what had the focus before.
