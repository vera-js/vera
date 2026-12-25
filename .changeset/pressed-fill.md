---
'@vera-components/button': patch
'@vera-components/button-group': patch
'@vera-components/toolbar': patch
---

A toggle shows whether it is on. A filled `<vera-button>` with `aria-pressed="false"` is soft now, and has its full color at `"true"`; it looked the same both ways. An outlined or plain one gets a light tint and a full edge while it is on. In a button group a pressed button of the page's own has the accent, where it had no look, and in a `<vera-toolbar>` too, with a checked radio, where it had the pale `--vera-hover`. A pressed `<vera-button>` in a toolbar keeps its own look.
