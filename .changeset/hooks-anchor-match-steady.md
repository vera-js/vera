---
'@verajs/hooks': patch
---

anchor: with `size: 'match'`, a layer whose length is not a whole number of pixels no longer grows by itself while it is open (a combobox's list became wider than its field, by the second). Its least length is the target's own, so it follows a target that becomes smaller too.

**A layer that was wide for its content becomes narrower when that content goes**, never under its target: a combobox's list as typing leaves out its widest rows. It kept the widest length it had had.

In a scaled block a layer is placed without the error of a rounded length.
