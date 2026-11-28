---
'@verajs/router': patch
---

Navigation under a base path, and Back:

- A navigation to a path with a fragment (`/docs#install`) stays on the page under a `<base>` element. The fragment was written with a relative `location.replace('#…')`, which resolves against the document's base URL, so under `<base href="/">` on any other path it loaded a new page. It is now written against the page's own URL: one history entry, one `hashchange`, `:target` set.
- Back restores the position the page was left at. The position was read after the new route rendered, so leaving a long page for a short one saved the short page's clamped position; it is now read before. Back to an entry with a fragment restores its saved position instead of jumping to the anchor.
- A link click under `setBasePath` strips the base once. The click stripped it and `navigate` stripped it again, so a route beginning with the base's own segments (`/app/app/settings` under `/app`) routed one level too far.
- A navigation reads the base once: the strip, the active links and the history write share one read, so a page with no `<base>` is searched once per navigation instead of three times.
- In development, the router warns `router-history-throttled` once when the browser did not keep a history write (Chromium and Firefox drop writes past 200 in 10 seconds; WebKit refuses one past 100), naming the route shown and the URL the address bar kept. Production builds are unchanged.
