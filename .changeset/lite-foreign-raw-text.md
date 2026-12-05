---
'@verajs/lite': patch
'@verajs/renderer': patch
---

In development, lite refuses a binding inside an SVG or MathML `<title>` or `<style>` beside an element there (`foreign-raw-text`), as core's renderer does: lite used to render a template core refuses. Both now run one shared check. In development the check no longer refuses a binding after a self-closed `<style/>` or `<title/>` inside SVG, which the browser reads as an empty element. Production bundles are unchanged.
