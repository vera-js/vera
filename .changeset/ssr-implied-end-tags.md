---
"@verajs/ssr": patch
---

ssr: a component that reads its children on the server finds them where HTML's own rules put them. Options inside an `<optgroup>` (a `<vera-select>` written with groups is now served with its choice and its rows), and a table, a list or a paragraph whose end tags are left out, are read as a browser reads them
