---
'@verajs/directives': patch
---

A directive wired after a root is active (a pack loaded on demand) follows its attribute. It was set up on elements added
later, but a new value written to one, or its removal, was not seen until something else widened the observer. Wiring
`untrusted` late no longer drops the changes made earlier in the same task.
