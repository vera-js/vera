---
'@verajs/jsx': patch
'@verajs/renderer': patch
---

JSX: `value` on an `option`, `progress`, `meter`, `li`, `data`, `button` or any other element with no live value is now the plain attribute. `<option value={''}>` had no `value`, so the select answered its label, `<progress value={0}>` stayed indeterminate, and a server dropped `value` from everything but form controls. `null` and `undefined` take the attribute away. `value` on `input`, `textarea`, `select` and `output` is controlled, as before. The same holds for a tag from `@verajs/renderer/tag`.
