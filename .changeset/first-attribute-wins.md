---
'@verajs/renderer': patch
'@verajs/ssr': patch
'@verajs/lite': patch
---

A name written twice in one tag, a static among them: the first one wins, as in HTML (compared by ASCII case, so `onClick` is `onclick`). A binding written after a static of its name (`class="a" class=${x}`) or `onClick=${fn}` after a static `onclick="…"` no longer applies, and a static after a binding of its name is dropped, on the client and the server alike. Before this, the binding replaced the static on the client while a later static stayed, so a template could render differently from how it is written. Two bindings of one name still both write, in order, so the last wins, as before; development now names it (`duplicate-binding`). Development names each dropped attribute (`duplicate-attribute`); lite renders no differently and names the same repeats. Put a static part and a value in one attribute instead: `class="a ${x}"`.
