---
'@verajs/renderer': patch
'@verajs/ssr': patch
---

A stray quote or `=` right before an expression in a tag (`<p a"${value}>`) is refused as a name that holds an expression, in development by the renderer and in every build by the server. Its value was dropped silently. The renderer's development build also names the attribute in `<p a=x b${value}>`, which failed with an unrelated error.

What may break: a server that rendered such a template until now throws on it. Remove the stray character, or give the attribute its `=`.
