---
'@verajs/renderer': patch
---

Hydration writes `.value` and `!value` on an element whose value nobody types: `output`, `progress`, `meter`, `li`, `data` and `button`. The server serves no such property, and adoption recorded it as if it had, so the element had no value until the bound one changed. A spread's `.value` is written the same way. What a person typed or chose before the script arrived, in an `input`, `textarea` or `select`, still stands.
