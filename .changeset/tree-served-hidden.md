---
'@vera-components/tree': patch
---

Rendered on a server, a closed branch is `hidden="until-found"`, so find-in-page opens it in the served page too. It was written with a plain `hidden`, which the script then left alone.
