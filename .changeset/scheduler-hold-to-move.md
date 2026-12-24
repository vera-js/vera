---
'@vera-components/scheduler': patch
---

With `movable`, a finger moves an event: hold it for 0.4 seconds, then move it. A finger that moves earlier scrolls the page, as before. `takeDrag` takes a `touchstart` too, for a list outside.

- Near an edge of the screen it scrolls the calendar, and where that ends the page.
- The held event has `data-vera-lifted`. The browser's own long-press menu, link drag and text selection are stopped while it is held.
- If you open a menu of your own on an event's `contextmenu`: on a touch screen it is now called when the finger lets go without a move, and no longer while it is down.
- Until now a long press began the browser's own drag, where it has one.
