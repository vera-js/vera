---
'@verajs/directives': patch
---

`@verajs/directives/compile`, for tools: `compileExpression(source, { call })`, where `call(name, args)` answers each call the language has no function for, dotted names too, and a field of its answer can be read: `cms.page(slug).title ?? 'Untitled'`. In an attribute a dotted call is refused, as before.
