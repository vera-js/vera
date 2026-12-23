---
'@verajs/directives': patch
---

A write no longer subscribes the hook that makes it. A `data-vd-watch` that sets `page`, or a persisted or query-bound key
restored inside a hook, used to run once more, for nothing, each time something else changed that key. Reads are unchanged:
one still follows a key that a nearer element declares later.
