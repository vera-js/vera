---
'@verajs/core': patch
---

Development names an option that `effect()` or `signal()` does not have, and lists the ones it has. A misspelled `timing` was ignored in silence, and the effect ran at the default time. `signal(value, null)` no longer throws in development, as it never did in production. Production is unchanged.
