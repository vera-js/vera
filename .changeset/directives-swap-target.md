---
'@verajs/directives': patch
---

A swap never writes into a `<style>` or a `<script>`: `data-vd-fetch` and `data-vd-stream` refuse such a target (`swap-refused-target`), before the request where `into` names it.
