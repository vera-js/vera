---
'@verajs/ssr': patch
---

A spread that follows a property binding in its tag (`<input .value=${v} ${spread(props)}>`) is served without searching the tag for each of its keys. The markup is the same.
