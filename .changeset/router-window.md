---
'@verajs/router': patch
---

A router started on an element in another window (an iframe, a popped-out window) reads and writes that window's URL, history, scroll and `<base>`, and follows its Back button. It used the window the module was loaded in. An element moved into another window takes the router with it at its next navigation, and a removed iframe or a closed window is let go, with any navigation still loading in it. A blank window (`window.open('')`, a `srcdoc` iframe) has no URL of its own, so a router there keeps the page's, as before. Routers connected in two windows at once follow one of them for as long as its element is connected, and development says so.
