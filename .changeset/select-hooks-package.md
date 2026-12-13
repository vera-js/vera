---
'@vera-components/select': minor
---

Select's hooks come from `@verajs/hooks`, the one package the hooks became (an entry per hook): `@vera-components/select` depends on `@verajs/hooks` in place of `@vera-hooks/listbox`, and its files import `@verajs/hooks/listbox`, which imports `@verajs/hooks/light-dismiss`. Under a bundler nothing changes for the app: npm installs the new dependency. **What it breaks:** a page that loads select from a CDN through an import map must map `@verajs/hooks/listbox` and `@verajs/hooks/light-dismiss` (the files `dist/vera-hooks-listbox.min.js` and `dist/vera-hooks-light-dismiss.min.js` of `@verajs/hooks`) where it mapped `@vera-hooks/listbox` and `@vera-hooks/light-dismiss`; the README's map shows them. The select code is otherwise unchanged.
