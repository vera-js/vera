---
'@verajs/motion': patch
---

A scroll region whose motion was off when the page loaded (a visitor who asked for reduced motion, or `disableOnTouch` on a touch device) no longer keeps a second hold on its rules once motion is turned on. Turning motion on activated each element again over rules it still held, so removing the element afterwards left its rules in the page's sheet. The region now clears before it activates again, whichever way motion is turned.
