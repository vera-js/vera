# @verajs/directives

## 0.3.6

### Patch Changes

- 2d3ec78: `data-vd-each`: a list is drawn while the focus is in a form with a field named `parentNode`, where the page had stopped answering, and a row that is a form with a button named `remove` leaves with its item.

## 0.3.5

### Patch Changes

- 557704c: A form gives its named fields in place of its own properties, and a document its named forms and images. The walk, the state lookup and the event handling now read an element by the platform's own methods, so a form with a field named `children`, or a form named `host`, no longer stops the page's directives.

## 0.3.4

### Patch Changes

- 80e67e4: A tool can ask which directives do nothing on an element: `directiveRefuses(name, element)` from `@verajs/directives/compile` answers the code of the refusal, or `null` where none is known. No page carries it.
- ec7f471: `compileExpression` of `@verajs/directives/compile` takes `missing(name, at)`, asked for each value that is `null` or `undefined` where arithmetic or a function of the language is about to work on it. What it answers stands in for the value, and it may throw, so a tool can refuse `'Dear ' + name` in place of writing "Dear null". Without it every expression answers as before.
- d9cf284: `data-vd-each`: the template says how many rows stand after it, in `data-vera-each`, written by the server and kept by the browser, and that many are taken over. A page that writes its rows itself writes the number on the template too.

## 0.3.3

### Patch Changes

- d47e62f: `@verajs/directives/compile`, for tools: `compileExpression(source, { call })`, where `call(name, args)` answers each call the language has no function for, dotted names too, and a field of its answer can be read: `cms.page(slug).title ?? 'Untitled'`. In an attribute a dotted call is refused, as before. `bindRefuses(name, element)` there answers whether `data-vd-bind-<name>` is refused, by the rule the bind itself asks.
- c88cd24: `data-vd-each`, from `@verajs/directives/each`: an element for every item of a list, `<template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li>…</li></template>`. A row keeps its element, focus and typing where its item goes, may write its own item and have state of its own, and is taken over where the server wrote it.
- 8856e18: `describeDirectives()` names its two families, `on-*` and `bind-*`. It answered `(unnamed family)` for both.
- 4dde488: `data-vd-list` takes `tokens: 'tag'`: a facet whose attribute holds several values parted by spaces, so `data-tag="fruit red"` is found by `fruit` and by `red`. A name in `facets` compares the whole attribute, as before.
- 8e2fb1c: `??` in expressions, as in JavaScript: `name ?? 'nobody'` gives way for `null` and `undefined` alone. Beside `||` or `&&` it needs parentheses (`nullish-mixed`).
- c88cd24: A handler, `data-vd-sync` and `ctx.set` write through a path: `{ cart.total: 0 }`, `{ rows.1.name: 'x' }`. The value at the first name is copied along the path and written back, so `watch` and `persist` see the change. It was refused as `key-not-writable`, which now names a path with a step missing.

## 0.3.2

### Patch Changes

- aa23926: An object inside `data-vd-state` holds its values with the `expressions` pack wired, as it does without it: after `{ cart: { total: 4 } }`, `data-vd-text="cart.total"` writes 4. It wrote `[object Object]`. A value in it may use the keys declared before it, and two elements with the same `data-vd-state` text no longer share the object.
- 0b1635f: A swap never writes into a `<style>` or a `<script>`: `data-vd-fetch` and `data-vd-stream` refuse such a target (`swap-refused-target`), before the request where `into` names it.
- e0f3103: `data-vd-swipe`: a picture or a link dragged from inside the element is no swipe. In Safari the drag ends with no `pointerup`, so the next release over the element, of another press, ran a swipe. A page that cancels the `dragstart` keeps its swipes.
- 0d818fd: With the `untrusted` pack wired, a component rendered on or under `data-vd-untrusted` is served with its directives as written, in shadow and in light DOM, and so is every component in it. Where the markup's tags do not nest, everything after them in it is served that way too.

## 0.3.1

### Patch Changes

- f925486: In development, a page that wires directives through `@verajs/directives/core` alone, as motion does, is no longer told that its attributes do nothing. One that nothing wired answers is still named.

## 0.3.0

### Minor Changes

- 3ab6e07: A `data-vd-fetch` that runs without a person's act (`on: 'load'`, `vera:in-view`, any trigger but a click, a submit, a key, a pointer press or a field's change) may only read: GET or HEAD. Any other method, or a `body`, is refused with `fetch-auto-send` and nothing is sent.
  
  What may break: a page that sends on such a trigger allows it where it wires the pack, `remote({ allowAutoSend: (url) => url.pathname === '/seen' })`, or `true` for every address.
- e97f23e: `data-vd-fetch` goes by the answer's `content-type`: `text/html` is swapped in, `application/json`, `text/json` and any type ending in `+json` patch state (in any letter case), and any other type, or none, is refused with `fetch-not-html`, before the body is read and with nothing written. Where there is nothing to show, answer 204: it writes nothing and `status` reads `idle`. A refused answer is no longer held by `cache`, and the `status` key stays `error` after `fetch-foreign-markup`.
  
  What may break: a server that answers markup sends it as `text/html`, and one that answers with nothing to show, such as a bare "OK", sends a 204. A 204 leaves the target as it is: to empty it, answer an empty `text/html`. A `new Response(html)` made by hand, as in a service worker or a test, needs the header `content-type: text/html`.
- ccdd635: `send` on a `data-vd-stream` WebSocket needs `remote({ socketSend: true })`. Without it the stream opens and its messages patch state as before, and `send` is refused (`stream-socket-send`).
  
  What may break: a page whose `data-vd-stream` uses `send` adds one option, `wireDirectives([remote({ socketSend: true })])`.

### Patch Changes

- 20e4b3e: A page can allow its own bound `<meta http-equiv="refresh">`, which every tier refuses by default. `allowRefresh(true)` or `allowRefresh((url, element) => boolean)`, from `@verajs/renderer/allow-refresh` or `@verajs/directives/allow-refresh`, goes in `renderer({ allowRefresh })` or `interactions({ allowRefresh })`. The function is given the URL the browser would go to, and only `true` writes the value. A `javascript:` or `data:` target and every other `http-equiv` stay refused. A server serves it under `allowRefresh(true)`.
- e7155d0: A page with both the kernel (`@verajs/directives/core`, wired with motion) and the full engine is no longer told that the
  kernel's directives are unknown, nor that a loader failed to find them. A name nobody runs is still reported, once the page
  has loaded, so a pack wired by a later script is not reported either. Wiring a kernel directive into the engine says where it belongs.
- 0afd152: `data-vd-scroll-lock` and `data-vd-doc-class` count their holders on the document, so two copies of the pack on one page share the count:
  the last to let go used to leave the page locked. A popped-out window has a count of its own, and an overflow the page writes while it is
  locked stays. A `data-vd-focus-trap` inside another keeps the focus: one Tab moved it twice, past an item or out of the inner trap. A
  trap inside a shadow root goes round its own items, and Tab from the trap element itself goes to the first item.
- ade8d34: `@verajs/directives/poll`: a `data-vd-fetch` with `every: '30s 2m 5m'` asks again on that rhythm, once the page wires
  `remote({ poll })`. It is an entry of its own, so a page that never polls does not load it. A tick that brings the same answer
  leaves the page alone, news starts the rhythm again, and it stops while the page is hidden, while `when` is not true and
  after `idle` (15 minutes by default) without input. GET only.
- cf3e794: `data-vd-fetch` always sends `x-vera-fetch: 1`. A `remote({ headers })` that spelled it, or `Content-Type`, with capitals had its value joined to the pack's own.
- f983b5a: What an action, a handler or a directive throws is always recorded, under a code of ours. A thrown `DOMException` was filed
  under its number (12 for a bad selector), an error with a string code of its own under that (`ENOENT`), and a thrown `null` or
  `undefined` was not recorded at all: it raised a second error in its place. A handler that parsed and then threw is
  `directive-threw`, where it was `value-bad`, "could not parse". Development says the error's own code beside its message.
- b02739f: A second element with the same unknown `data-vd-*` name gets the same advice as the first. With a loader wired, the first was told
  the loader declined the name and every later one to wire its pack.
- 86cb032: A `data-vd-watch` whose assignments throw is reported (`directive-threw`) and keeps watching. It used to stop for good: one bad
  change left it silent on every later one, where an `on-*` handler that threw still runs at its next event.
- b44c771: A write no longer subscribes the hook that makes it. A `data-vd-watch` that sets `page`, or a persisted or query-bound key
  restored inside a hook, used to run once more, for nothing, each time something else changed that key. Reads are unchanged:
  one still follows a key that a nearer element declares later.
- 76f832b: Development says when `interactions({ … })` is given an option it does not have, as `remote` and `sensors` already did.

## 0.2.0

### Minor Changes

- 12cf2ee: **Breaking:** a `data-vd-stream` over a WebSocket patches state only by default. A page whose socket pushes markup
  today stops swapping it: each markup message is refused (`stream-socket-markup`) and the target keeps its content. To
  keep swapping it, wire the pack with `remote({ socketMarkup: true })`, once, for a page whose ws endpoint is its own end
  to end. Pushed markup runs with the page's authority, and nothing on a WebSocket names the origin that answered its
  handshake, which is why it is opt-in. JSON patches over a socket, and everything over an EventSource (each of its
  messages names its origin), are unchanged.

### Patch Changes

- fae895c: A bound `allow` keeps everyday features (`fullscreen`, `autoplay`, …) but drops each device feature (camera, microphone, geolocation, display-capture, usb, serial, hid, bluetooth, midi, speaker-selection, xr-spatial-tracking and the motion and light sensors) and each credential or privacy feature (payment, publickey-credentials-get/-create, identity-credentials-get, otp-credentials, clipboard-read, storage-access, local-fonts, idle-detection, window-management) unless the same `<iframe>` names it in a markup-written `data-vd-allow-devices`; each drop is reported (`bind-allow-dropped`). A value with nothing dropped is written as given. `attributionsrc` joins the refused bind targets.
- 71d8508: A directive stops when its element leaves an element passed to `activate(element)` for a place in the same tree that nothing
  activated, and starts again when it is moved back. It kept running there before, and removing it later did not stop it. One
  added to such an element and moved out in the same task is not set up. This is only in a tree that is not itself active, such as
  a shadow root the page never activated: the document is active from the start, and moves in it still restart nothing.
- 0a4b81c: The kernel (`@verajs/directives/core`) starts a directive only in a tree it observes. An element moved into a document the
  kernel does not observe (an iframe's), and then written, unmarked, reordered or added to in the same task, was started there
  and never destroyed. So was a live one whose old parent was removed in the task that moved it.
- cb2b165: A directive wired after a root is active (a pack loaded on demand) follows its attribute. It was set up on elements added
  later, but a new value written to one, or its removal, was not seen until something else widened the observer. Wiring
  `untrusted` late no longer drops the changes made earlier in the same task.
- fae895c: A light-DOM component inside an observed root is no longer observed a second time, and an element's directives are scanned once. Activation in light DOM is faster (one mutation record per change instead of several), with the same results.
- 56c315f: A directive moves with its element. Moved into another tree (the document and a shadow root, two shadow roots, another
  document), it is torn down and set up again there, once, so it reads the scope it now lives in; before, it kept running
  against the tree it had left. A reorder or re-append within the same tree restarts nothing. The kernel
  (`@verajs/directives/core`) does the same, except for an element whose old parent left the document in the same task:
  the old tree can't be read then, so the kernel leaves it running, where the engine restarts it.
- cd815cd: A directive is set up only in a root the engine serves. An element whose attribute was written, whose `data-vd-untrusted`
  was lifted, which was reordered or which was added, and which in the same task left for a root that is not activated (or
  left the page), was set up there and never torn down. It is now torn down if it was live and set up nowhere until an
  activated root holds it. An element added and removed in one task is no longer set up and torn down again: its `setup`
  does not run.
- b4d8b86: The remote pack judges an answer by the address that answered, not the one asked: a same-origin address that redirects
  to another site is that site's answer (its markup is refused; its JSON only if its origin is allowed), and a stream's
  messages are judged by the origin they came from (a refused origin ends the stream, `status` `error`). With
  `remote({ headers })`, every redirect is refused (`fetch-redirect-refused`), so the page's header values never reach
  the redirect's target; `remote({ redirects: true })` follows them again. A test that mocks `fetch` with
  `new Response(html)` must give it a `url` and a `basic` type, or serve the file.
- 0798cab: A camelCase key in `data-vd-style` (`backgroundColor`) styles nothing, in the browser or in server-rendered markup,
  since a style key is a CSS property name as `setProperty` takes it (`'background-color'`). Development now warns,
  naming the key and its dashed spelling (`style-camel-key`); production is unchanged.
- 81b477c: `data-vd-style` refuses a value that can make the browser fetch: `url(`, `src(`, `image-set(`, `image(`, `cross-fade(`, `element(` and any backslash (an escape can spell `url(`). The property is removed rather than left at its old value, and the refusal names it (`style-url-refused`). A page whose own values load images lifts the refusal where the pack is wired, `wireDirectives([interactions({ allowUrls: true })])`; markup cannot. `interactions` is still wired bare as before.
- fae895c: `data-vd-untrusted` can now hold in `@verajs/directives` as it does in `@verajs/directives/core`: wire the new `untrusted` pack (`import { untrusted } from '@verajs/directives/untrusted'`; `wireDirectives([untrusted, …])`) and nothing on or under the marker activates, server-renders or runs a delegated handler, including across shadow hosts, and a marker added to a live region tears it down. The pack is opt-in so a page that marks nothing pays nothing; development warns (`untrusted-not-wired`) when a marker is met with the pack not wired. In `@verajs/directives/core`, a link (`<a>`, `<area>`) at the top of a shadow root under a marked host is refused too; before, its URL's `host` stopped the climb to the marker.
- 5ac70a6: `watch` no longer stops a legitimate watch after ten changes from outside. Its cap counts only its own cascade: a
  firing woken while a watch's write is running belongs to that write's cascade, and a firing woken from outside starts a
  fresh one (a watch fed by another watch's write on every keystroke starts each keystroke at one); ten firings in one
  cascade run, the eleventh is refused with `watch-loop`. Before,
  a body that read nothing, `{ q: { page: 1 } }`, was refused from the eleventh change on.
  
  `persist` takes a comma list, `data-vd-persist="theme, cart.items"`: a repeated entry counts once, a dotted entry
  restores through its root, and an entry overlapping another in the same list is refused as `persist-overlap` while the
  rest wire. An entry is stored only once the visitor changes it from its declared default, so a site that changes its
  default still reaches a visitor who never chose; before, the first visit stored the default.
- 9198fe2: A quoted value in a diagnostic or a thrown message shows every character it holds. `JSON.stringify` escaped the controls below U+0020 but left DEL and the controls U+0080–U+009F, the zero-width and directional marks, the line and paragraph separators, the embedding, override and isolate controls, the invisible operators, the byte-order mark, the characters that render blank or join unseen (the soft hyphen, the grapheme joiner, the Hangul fillers, the Khmer inherent vowels, the Mongolian vowel separator) and the tag characters U+E0000–U+E007F raw, so a crafted name (`"report\u202Egpj.exe"`) could display as a different one in a terminal, a log or a page, and a tag run could carry a hidden string after a visible one. Each is now written as `\uXXXX`, a tag as both halves of its surrogate pair; ordinary text, accented and CJK included, is unchanged.
- 9babbdf: `data-vd-css`: scoped CSS written in markup. `@verajs/styles/css` takes an element's `data-vd-css` text, scopes it to that element with `@scope`, sanitizes and hashes it, and delivers it once per tree as an adopted sheet; `@verajs/styles/css-served` takes rules a server, build step or editor already scoped (a `<style data-vera-css="<hash>">` and the hash in the attribute) and only delivers them, with no pipeline. Both entries share one record per tree, run the pipeline once per distinct text, remove the rules a frame after their last element leaves, and restyle an element moved into another tree there. In the directives engine, a directive's own write-back of its attribute no longer restarts it, at no extra read or lookup.
- Updated dependencies [a49f7fd]
  - @verajs/core@0.5.3
