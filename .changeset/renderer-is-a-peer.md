---
'@vera-components/avatar': patch
'@vera-components/calendar': patch
'@vera-components/icon': patch
'@vera-components/input': patch
'@vera-components/kbd': patch
'@vera-components/rating': patch
'@vera-components/spinner': patch
---

`@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
