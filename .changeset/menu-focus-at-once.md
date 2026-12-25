---
'@vera-components/menu': patch
---

A menu that the component opens (the context menu's press or key, an arrow on the trigger, `show()`) takes the focus at once. It took it a moment later, at the popover's `toggle`, so a key pressed in between went to what had the focus before. The press that opened the menu chooses nothing in it: an Enter that a page's own handler opens it with is not heard as one on its first item, and neither is a held Enter or Space. `show('none')` after another `show()` leaves the focus where that one put it.
