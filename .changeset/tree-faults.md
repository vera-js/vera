---
'@vera-components/tree': patch
---

Three faults. An `aria-disabled` item could be chosen by a press, a key, a range or Ctrl+A. Space held down chose an item on and off in turn; it now does so once. With `@vera-components/tree/form`, a list that came after the element never became a form field, so its choice was not sent.
