---
'@vera-components/tooltip': patch
'@vera-components/hover-card': patch
---

Escape goes on to the page where only the pointer opened the tooltip or the card, over the page itself. It was taken there, so a page's own Escape needed a second press. In a dialog or a popover, and where the focus opened it, the first Escape is still its own. Its distance to the trigger has no specificity, so a class of yours changes it.
