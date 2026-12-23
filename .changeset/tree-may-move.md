---
'@vera-components/tree': patch
---

`tree.mayMove = (to, before, items) => boolean` says where a person may move items. It is asked at each place a drag comes to and at its drop, at Ctrl+V and at Alt with an arrow, before `beforetreemove`. A refused place shows no mark, and a refused key says "Not moved". `moveInto` does not ask it.

A closed branch that is refused, by `mayMove` or by the `may` of `takeDrag`, now opens under a drag that stays on it, as an allowed one does: it can hold a branch that is allowed.
