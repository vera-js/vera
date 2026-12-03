---
'@vera-hooks/light-dismiss': patch
---

Without `CloseWatcher`, an Escape pressed while text is being composed (an input method), or the key that ends the composition, is left to the input method and no longer dismisses.
