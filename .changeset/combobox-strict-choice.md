---
'@vera-components/combobox': patch
---

`strict`, in Firefox: after a refused submit, a choice from the list left the browser's message up over it, and a press on the rows under the message did nothing. The field is now valid as the choice is made, so the message goes.
