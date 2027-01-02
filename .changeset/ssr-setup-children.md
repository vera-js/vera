---
'@verajs/ssr': patch
---

With `@verajs/renderer/slots` wired on the server, a component's setup finds its children, as it does in the browser. They were taken out before setup ran: a select read no options and was served without its value and its list, and a light component's setup saw an empty element. A shadow component's children now never move; a light component's are its light content as its first render is written, which is the client's rule, so a child its setup removed is not distributed and an element its setup added is.
