---
'@verajs/core': patch
---

Development: an option `define()` does not have is named as `define()`'s, with the options it takes. It was named as `init()`'s, and the list offered `host`, which `define()` does not take. Production is unchanged.
