---
'@vera-components/dialog': patch
---

`confirm({ title, body, confirmLabel, cancelLabel, danger, signal, parent })`, from the new entry `@vera-components/dialog/confirm`, asks in a `<vera-dialog>` of its own and answers with a promise of true or false. A dangerous question starts on its cancel button.
