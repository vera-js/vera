---
'@verajs/ssr': patch
---

On the server, `style.setProperty(name, '')` and `style.setProperty(name, null)` remove the property, as in a browser. They wrote `color: ;` and `color: null;`.
