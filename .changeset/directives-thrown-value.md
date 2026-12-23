---
'@verajs/directives': patch
---

What an action, a handler or a directive throws is always recorded, under a code of ours. A thrown `DOMException` was filed
under its number (12 for a bad selector), an error with a string code of its own under that (`ENOENT`), and a thrown `null` or
`undefined` was not recorded at all: it raised a second error in its place. A handler that parsed and then threw is
`directive-threw`, where it was `value-bad`, "could not parse". Development says the error's own code beside its message.
