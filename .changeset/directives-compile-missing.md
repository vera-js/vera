---
'@verajs/directives': patch
---

`compileExpression` of `@verajs/directives/compile` takes `missing(name, at)`, asked for each value that is `null` or `undefined` where arithmetic or a function of the language is about to work on it. What it answers stands in for the value, and it may throw, so a tool can refuse `'Dear ' + name` in place of writing "Dear null". Without it every expression answers as before.
