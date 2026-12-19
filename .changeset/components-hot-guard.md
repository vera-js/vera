---
'@vera-components/select': patch
---

Under `@verajs/hot` in development, the entry evaluated again (a Vite re-run) defines `<vera-select>` again and hot swaps the live elements to the new code, where it used to warn `defined-twice` and keep the old code: the registration guard now tells a tag hot manages (its class carries `Symbol.for('vera.hot')`) from a real second copy of the package, which still warns and stands down. Production bundles are unchanged.
