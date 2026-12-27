---
'@verajs/hooks': patch
---

New: `@verajs/hooks/focus-handoff`, for a list that someone works through. When the row with the focus leaves, the focus goes on to the same control of the next row, or to a place you name when none is left, and `onLeave` tells how many there are. A held key acts on one row, and focus a person took elsewhere stays there.
