---
'@vera-components/tree': patch
---

With `@vera-components/tree/form`, a `name`, `required`, `selection` or `required-message` given as a property, as JSX gives it, stays after a choice, a reset and a restore. The first choice lost them, so nothing was sent. `required={false}` and a name of `undefined` are none.
