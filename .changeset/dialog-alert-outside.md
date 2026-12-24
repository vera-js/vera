---
'@vera-components/dialog': patch
---

An alert dialog does as its `dismiss` says. `dismiss="outside"` on a `<vera-dialog>` with `role="alertdialog"` closes it on a press outside, and `dismiss="ask"` asks at one; both were passed over there. **If you wrote either on an alert dialog and want no press outside to close it, take it off.** With no `dismiss` an alert dialog stays open as before, and so does `confirm({ danger: true })`.
