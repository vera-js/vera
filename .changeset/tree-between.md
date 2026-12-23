---
'@vera-components/tree': patch
---

Items move between two items. `movable="between"` lets a drag go before or after an item as well as into a branch, with a line at the place, and Alt with an arrow moves the focused item, or the selected ones, up, down, into the branch above or out. `moveInto(items, branch, before)` takes the item to put them in front of, `before` is told in `beforetreemove`, `treemove` and `treedrop`, and `takeDrag`'s `may` is asked with it. `placed-message` says the place. A bare `movable` is as it was.

`moveInto(items, branch)` now puts items that are in the branch already at its end; it left them where they were. A button in a label with `tabindex="-1"` and `aria-hidden="true"` is pressed without taking the focus, choosing the item or starting a drag, and what is `aria-hidden` in a label is no part of the name that typing, the filter and the messages use.
