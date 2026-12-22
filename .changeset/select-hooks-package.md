---
'@vera-components/select': minor
---

Select's hooks come from `@verajs/hooks`, the one package the hooks became (an entry per hook): `@vera-components/select` depends on `@verajs/hooks` in place of `@vera-hooks/listbox`, and its files import `@verajs/hooks/selectable` (the listbox hook, renamed for what it does), which imports `@verajs/hooks/light-dismiss`. The combobox trigger the hook held is select's own now; what select does and its API are unchanged. Under a bundler nothing changes for the app: npm installs the new dependency. **What it breaks:** a page that loads select from a CDN through an import map must map `@verajs/hooks/selectable` and `@verajs/hooks/light-dismiss` (the files `dist/vera-hooks-selectable.min.js` and `dist/vera-hooks-light-dismiss.min.js` of `@verajs/hooks`) where it mapped `@vera-hooks/listbox` and `@vera-hooks/light-dismiss`.
