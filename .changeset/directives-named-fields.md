---
"@verajs/directives": patch
---

A form gives its named fields in place of its own properties, and a document its named forms and images. The walk, the state lookup and the event handling now read an element by the platform's own methods, so a form with a field named `children`, or a form named `host`, no longer stops the page's directives.
