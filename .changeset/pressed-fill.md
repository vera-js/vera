---
'@vera-components/button': patch
'@vera-components/button-group': patch
'@vera-components/toolbar': patch
---

A toggle shows whether it is on. A filled `<vera-button>` with `aria-pressed="false"` is soft now, and has its full color at `"true"`; it looked the same both ways. An outlined or plain one gets a light tint and a full edge while it is on. One with `role="radio"` shows `aria-checked` so too. In a button group a pressed button of the page's own gets a tint and an edge of `--vera-accent`, where it had no look, and in a `<vera-toolbar>` too, with a checked radio, where it had the pale `--vera-hover`. The color of its words stays the page's. A `<vera-button>` in a toolbar keeps its own look.
