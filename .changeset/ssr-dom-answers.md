---
'@verajs/ssr': patch
---

A component your code builds keeps what you gave it on the server whichever call places it (`insertBefore`, `before`, `after`, `replaceWith`, `replaceChild`, `insertAdjacentElement`), as `appendChild` did; one parsed from markup and moved is rendered from its tag. A component has its name while it is constructed, so `internals = this.attachInternals()` works. `insertAdjacentElement` moves the element instead of copying it, `hidden = 'until-found'` is served as written, `popover = null` and `role = null` take the attribute off, `innerText = null` is no text, and `tagName` and `getElementsByTagName` keep the case of an SVG name.
