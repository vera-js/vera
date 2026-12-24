---
'@vera-components/combobox': patch
---

**The first Down or Up in a list goes to the row that is the field's own text**, where there is one: a field that holds "9:30 AM" starts at 9:30 and not at the first time of the day. The next press moves on from it. Before, the list was scrolled to that row and the arrow still went to the first. Once something is typed the arrows start from the input, as before.
