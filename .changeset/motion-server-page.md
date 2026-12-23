---
'@verajs/motion': patch
---

`renderMotion` and `renderHostMotion` take a page `parsePage` from `@verajs/ssr` parsed, so a server needs no jsdom. The page's CSP
`nonce` is on every `<style>` they write (`renderHostMotion` takes the option too): a strict `style-src` blocked the served sheets, and
the first paint had no motion. An element that could not be served is named with its reason, not only counted.
