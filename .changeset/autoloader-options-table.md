---
'@verajs/autoloader': patch
---

Production behaves as it did; its file is two bytes smaller. In development, `autoloader()` or `directiveLoader()` given a string where its options go no longer warns about an unknown option for each letter.
