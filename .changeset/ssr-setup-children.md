---
'@verajs/ssr': patch
---

With `@verajs/renderer/slots` wired on the server, a component's own code finds its children, as it does in the browser, and an element that draws nothing keeps them.

- They were taken out before the element was connected. A select read no options and was served without its value and its list; a component that reads its text in `connectedCallback` read none. They are in the element now in `connectedCallback` and in its setup.
- A light element that renders no template (a class with nothing in it, one that only adds a class or a listener, `init` with a setup that returns no render) was served with its children inside the hidden element for unassigned content, and a light-tree statement. It is served as written, as the browser leaves it. An element that does render a template with no `<slot>` still has them hidden, as in the browser.
- A shadow component's children never move. A light component's are its light content as its first render is written: a child its setup removed is not distributed, and an element its setup added is.
- A light-mode select (`<vera-select light>`) that holds `<option>`s is now served with its list. The client's select has no `<option>` left to read in that page, so on hydration it says it fell back and renders again, with an empty list: after scripts the list was empty before this change too, and it was not said.
