---
'@verajs/ssr': patch
---

With `renderToStringAsync`, a light component that waits before its setup keeps its own styles. When a sibling began while it waited, its styles were filed under the sibling, and later pages with only that component were served without them.
