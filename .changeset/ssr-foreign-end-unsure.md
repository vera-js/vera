---
'@verajs/ssr': patch
---

The server's scan reads one more end-tag shape inside SVG or MathML content conservatively: where the browser may keep
the foreign element open, the values that follow are escaped for either reading.
