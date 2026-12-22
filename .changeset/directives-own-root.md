---
'@verajs/directives': patch
---

A directive is set up only in a root the engine serves. An element whose attribute was written, whose `data-vd-untrusted`
was lifted, which was reordered or which was added, and which in the same task left for a root that is not activated (or
left the page), was set up there and never torn down. It is now torn down if it was live and set up nowhere until an
activated root holds it. An element added and removed in one task is no longer set up and torn down again: its `setup`
does not run.
