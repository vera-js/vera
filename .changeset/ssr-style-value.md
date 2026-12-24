---
'@verajs/ssr': patch
---

On the server, a value set through `style` (`style.color = …`, `style.setProperty(…)`) is read as CSS reads it: strings end at a line break, comments and an unquoted `url(…)` hold no quotes, and a value that is not one whole declaration sets nothing, as in a browser. A declaration of the `style` attribute that is not whole is left out when another is written.
