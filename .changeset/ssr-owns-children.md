---
'@verajs/ssr': patch
---

With `@verajs/renderer/slots` wired on the server, a component that declares `ownsChildren` keeps its children where they were written, as it does in the browser. They were served inside the hidden element for unassigned content, where nothing on the client takes them out: a badge, card or tabs rendered on the server showed no text.
