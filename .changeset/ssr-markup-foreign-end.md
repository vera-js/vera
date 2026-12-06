---
'@verajs/ssr': patch
---

An end tag inside `<svg>` or `<math>` that closes nothing opened there (`<div><math></div><my-comp>`) may close an
HTML element around it, and the server, which does not track HTML elements, cannot tell. A component after it is left
for the client to render, as before, and the server now says so: `ssr-markup-foreign-end`, once per component and once
for the page.
