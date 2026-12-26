---
'@vera-components/resizer': patch
---

In a flex row, or a flex column with a height, a part grows no further than the row has room for: it stops where the others are at their own minimum. End goes to that limit, and `aria-valuemax` says it once it was met. A row that scrolls along, wraps or grows with its content has no such limit, as before.
