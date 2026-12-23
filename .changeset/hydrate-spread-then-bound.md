---
'@verajs/renderer': patch
---

A binding written after a spread in the same tag keeps its value when server markup is adopted. `<p ${spread({ id: null })} id=${x}>` lost its `id` at hydration, since the spread was applied over a value already taken as committed; it now commits after the spread, as in a client render.
