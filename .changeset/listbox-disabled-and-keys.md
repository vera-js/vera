---
'@vera-hooks/listbox': patch
---

A disabled listbox picks and activates nothing, by key or by press. Keys that are part of an input method's composition pick, create and remove nothing. Picking the option already chosen in a single listbox is no change: it closes the list and commits nothing, as a native select says nothing for it. ArrowUp opens a closed list. Home and End in a search line move its text cursor instead of the active row.
