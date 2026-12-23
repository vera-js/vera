---
'@verajs/motion': patch
---

A list with a `stagger` of its own inside a staggered list no longer takes a place in the outer group: the outer items started one
step late, or came back one step late, for an element that animates nothing. On the client and in the server pass.
