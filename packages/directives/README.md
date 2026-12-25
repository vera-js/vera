# @verajs/directives

Attribute-activated behavior for VeraJS — the adjectives to the component system's nouns.

A directive is a `data-vd-*` attribute that makes ordinary markup do something. There is no build
step, no compile pass and **no hydration**: handlers are matched by attribute at dispatch time from
one root listener, so markup swapped in from a fetch, a server render or a CMS is live the instant
it lands.

```html
<div data-vd-state="{ open: false }">
  <button data-vd-on-click="{ open: !open }" data-vd-bind-aria-expanded="open">Menu</button>
  <nav data-vd-show="open">…</nav>
</div>
```

## Install

```sh
npm i @verajs/core @verajs/renderer @verajs/directives
```

<!-- recipe -->
```js
import { wire, init, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { directives, wireDirectives, expressions, interactions, stateOf, settled } from '@verajs/directives';

/** The engine activates per component; the packs supply the vocabulary. */
wire([renderer, directives]);
wireDirectives([expressions, interactions]);

customElements.define('menu-bar', class extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      return () => html`
      <div data-vd-state="{ open: false, count: 0 }">
        <button data-vd-on-click="{ open: !open, count: count + 1 }">Menu</button>
        <nav data-vd-show="open" data-vd-class="{ busy: count > 3 }">…</nav>
      </div>`;
    });
  }
});

document.body.append(document.createElement('menu-bar'));
await settled();

const region = document.querySelector('menu-bar').shadowRoot.querySelector('[data-vd-state]');
region.querySelector('button').click();
await settled();
console.assert(stateOf(region).open === true, 'the handler ran with no hydration step');
```

**User content goes under `data-vd-untrusted`.** Put the marker on the element that holds HTML your users wrote: nothing
on or under it activates, server-renders or runs an `on-*` handler, across shadow roots. The engine honors it once the
`untrusted` pack is wired (`import { untrusted } from '@verajs/directives/untrusted'`; `wireDirectives([untrusted, …])`,
before activation), so a page that marks nothing pays nothing; development warns when a marker is met with the pack not
wired (`untrusted-not-wired`). The kernel (`@verajs/directives/core`, below) has it built in.

Whoever writes a directive is trusted with the state it stands in, with stored keys (`persist`), and with where an answer
goes (`into`). HTML from anyone else goes under `data-vd-untrusted`.

**A directive moves with its element.** Moved into another tree (from the document into a shadow root, between two
shadow roots, into another document), each of its directives is torn down and set up again there, once, so it reads
the scope it now lives in. Moved within its own tree (a reorder, a re-append), it keeps running and nothing restarts.
One move within a tree does stop it. Where the page activated a single element (`activate(element)`) in a tree that is not
itself active, a directive moved out of that element to a place nothing activated is torn down, and set up again when
it is moved back. The document is active from the start, so on an ordinary page this never happens.
In the kernel, an element whose old parent left the document in the same task is not restarted (the old tree can't
be read then); the engine restarts it.

## Size

Enrolled per ENTRY rather than as one number, because one number would mislead: the root bundle
re-exports every pack, while a typical app wires the engine plus expressions and interactions.

| entry | gzip | what it is |
| --- | --- | --- |
| `@verajs/directives/reactivity` | <!--size:directives.gzip.bytes-->7 962 B<!--/size:directives.gzip.bytes--> | the engine — registry, activation, context, delegation (core external) |
| `@verajs/directives/standalone` | <!--size:directives-standalone.gzip.bytes-->13 986 B<!--/size:directives-standalone.gzip.bytes--> | the engine with its own store, for a page running no vera |
| `@verajs/directives/core` | <!--size:directives-core.gzip.bytes-->2 100 B<!--/size:directives-core.gzip.bytes--> | the kernel alone: find, wire, watch, rebuild, tear down |
| `@verajs/directives/expressions` | <!--size:directives-expressions.gzip.bytes-->2 594 B<!--/size:directives-expressions.gzip.bytes--> | arithmetic, comparisons, calls |
| `@verajs/directives/interactions` | <!--size:directives-interactions.gzip.bytes-->5 486 B<!--/size:directives-interactions.gzip.bytes--> | events, reflections, state |
| `@verajs/directives/query` | <!--size:directives-query.gzip.bytes-->3 325 B<!--/size:directives-query.gzip.bytes--> | `route`, `query`, `list` |
| `@verajs/directives/sensors` | <!--size:directives-sensors.gzip.bytes-->3 254 B<!--/size:directives-sensors.gzip.bytes--> | environment → state |
| `@verajs/directives/remote` | <!--size:directives-remote.gzip.bytes-->4 611 B<!--/size:directives-remote.gzip.bytes--> | server-driven interactions |

Packs you never import cost nothing — pinned by a Rollup tree-shaking test, not asserted.

## Event payloads

A handler reads the event that ran it through `$` variables:

<!--payloads-->
- every base — $type
- `click`, `dblclick`, `mousedown`, `mouseup`, `mousemove`, `contextmenu`, `pointerdown`, `pointerup`, `pointermove` — $x $y $button $type
- `keydown`, `keyup`, `keypress` — $key $type
- `input`, `change` — $value $checked $type
<!--/payloads-->

```html
<input data-vd-on-input="{ q: $value }" />
```

They are primitives by construction rather than the event object: native event properties live on
prototypes, so exposing them would mean handing attribute text the entire DOM API. Register your own base
with `wirePayloads({ 'my:event': { n: (e) => e.detail.n } })`, list the vocabulary with
`describePayloads()`, and know that an unknown `$var` refuses the whole handler rather than quietly
writing `undefined`.

**Two object keys are refused, in every `data-vd-*` value.** `__proto__`
is refused by name: it is the one key with accessor semantics on assignment, so a carrier that
copied it would have its prototype replaced rather than gaining a property — reads then resolve
through the injection while `Object.keys` shows nothing. `constructor` and `prototype` remain legal
KEYS (ordinary own properties on the null-prototype objects the grammar builds) and remain refused
as PATH SEGMENTS, where `a.constructor.constructor` is the classic escape. A key repeated in one
object — `{ a: 1, a: 2 }` — is refused rather than resolved to the last value, for the same reason
a malformed keyframe is: choosing a winner is the engine guessing at an intent nobody wrote.

**Fading `show` out is CSS, not a feature.** `show` sets `hidden`, which takes an element off the screen at once. Keep it
drawn while it is `hidden`, and let `visibility` hide it:

```css
nav[data-vd-show] { transition: opacity 0.3s, translate 0.3s, visibility 0.3s; }
nav[data-vd-show][hidden] {
  display: block !important;  /* still drawn, so there is something to play; directives' own rule is !important */
  position: absolute;         /* out of the layout at once; leave it out to keep the space */
  visibility: hidden;         /* no clicks, no focus, not read aloud */
  opacity: 0; translate: 0 -8px;
}
@media (prefers-reduced-motion: reduce) { nav[data-vd-show] { transition: none; } }
```

It plays both ways, and turns round from where it is when `show` changes halfway. Don't put `display` in the transition with
`allow-discrete` for this: Firefox 159 says it supports it and still takes the element away at once.

## The packs

- **`expressions`** — the value tier. Without it a value is a literal or a state path; with it,
  arithmetic, comparisons, `&&`, `||`, `??`, ternaries and a small allowlist of calls. `name ?? 'nobody'` gives way for `null` and
  `undefined` alone, so 0, `false` and an empty text stay; beside `||` or `&&` it needs parentheses, as in JavaScript. `compileExpression(source)` is the
  same compiler, for code: it returns a function that takes `read(segments, global)` (a state path split on `.`, and whether it
  began with `@`) and returns the value. For a tool that has functions of its own, `@verajs/directives/compile` has the same
  `compileExpression` with a `call(name, args)`, which answers each call the language has no function for, a dotted name as written:
  `cms.page(slug).title ?? 'Untitled'`. It also takes `missing(name, at)`, asked for each side of `+ - * / %`, for what a unary `-` negates and for each
  argument of the language's own functions that is `null` or `undefined`: `name` is the operator or the function, `at` its place in the source. What it
  answers stands in for that value, and it may throw. Without it `'Dear ' + name` is "Dear null" where there is no name. Comparisons, `!`, `&&`, `||`, `??`
  and the ternary never ask, nor do the arguments `call` is given. **`compileExpression` has no limit on length:** the 4,096 characters are an attribute's.
  A very long chain can run out of stack as it is evaluated: in Node `1+1+…` gave its answer with 10,000 terms and not with 20,000, and with `missing` it
  runs out sooner: 5,000 answered and 10,000 did not. So a tool that takes the text from somebody else sets a limit of its own: 4,096 characters, as the
  attribute has, are 2,048 such terms, which answer either way. No page needs this entry: an attribute has no such call.
- **`interactions`** — `state`, the `on-*` event family, `show`, `class`, `style`, `bind-*`, `sync`,
  `text`, `every`, `watch`, `focus-*`, `scroll-*`, `persist`, `copy`, `doc-class`, `init`.
  A `bind-*` to a navigation, script or fetch sink (`href`, `xlink:href`, `src`, `srcdoc`, `on*` and the rest), to `to`, `from`, `by` or `values`
  (an SVG animation's; by name, so on any element), or to another directive's attribute (`data-vd-*`, in any namespace: `data-foo-vd-bar` is
  refused whether or not a kernel of that namespace is on the page), is refused in upper or lower case, whatever the value, and so are
  `http-equiv`, `sandbox`, a `type` on every `<script>`, and a `content` on an element with an `http-equiv`. `text` is refused on a `<script>` (a JSON data block too), a `<style>` (an SVG one too), `<iframe>`,
  `<noscript>`, `<xmp>`, `<noembed>`, `<noframes>` and `<plaintext>`. Write those in markup, or in a component's template, which
  follows the renderer's rules. In an XML document another prefix for the xlink namespace (`xl:href`) is not known to these rules, nor to the renderer's.
  A tool that offers binds asks the same rule: `bindRefuses(name, element)` from `@verajs/directives/compile` answers `true` for a name no bind
  writes. The element is any object with `localName` and `getAttributeNames()`. Without one it answers by name alone, and `false` for the two
  names that depend on the element: `type` (refused on a `<script>`) and `content` (refused beside an `http-equiv`). It answers `false` for `allow`
  too: that binds, and its device features are screened as follows.
  `directiveRefuses(name, element)`, beside it, asks for any directive: the code it is refused with on that element, such as `text-refused-target`
  for `text` on a `<style>`, or `null`, which means not known to be refused. It knows `text`, `bind-*`, `sync` on an element with no `value` and
  `each` off a `<template>`. A custom element's `sync` is `null`, since only the running element says whether it has a `value`; what depends on a
  directive's value or on what stands in the element is for `rejections()` on the running page. On a `<template>` without `data-vd-each` no
  directive starts, so nothing is refused and the answer is `null`.
  An iframe's `allow` binds, but a device feature in it (`camera`, `microphone`, `geolocation`, `display-capture`, `usb`,
  `serial`, `hid`, `bluetooth`, `midi`, `speaker-selection`, `xr-spatial-tracking` and the motion and light sensors), or
  a credential or privacy feature (`payment`, `publickey-credentials-get`, `publickey-credentials-create`,
  `identity-credentials-get`, `otp-credentials`, `clipboard-read`, `storage-access`, `local-fonts`, `idle-detection`,
  `window-management`), passes only when the same `<iframe>` carries `data-vd-allow-devices` naming it, written in markup (no bind can write
  it); any other is removed and reported (`bind-allow-dropped`). A grant through `allow` is made in your page's name.
  `style`'s keys are CSS property names, as `setProperty` takes them (`'background-color'`, `'--gap'`): a camelCase key
  (`backgroundColor`) styles nothing, in the browser or in server-rendered markup, and development warns with the
  dashed name. It refuses a value that can make the browser fetch (`url(`, `image-set(` and the rest of the image
  family, any backslash, on a custom property too), so state that markup can reach never loads a URL; the property is
  removed and the refusal names it. A page whose own values load images lifts it when it wires the pack, never in
  markup:
  `wireDirectives([expressions, interactions({ allowUrls: true })])`.
  A `bind-content` on a `<meta http-equiv="refresh">` is allowed the same way, by an entry of its own:
  `interactions({ allowRefresh: allowRefresh((url, element) => …) })`, with `allowRefresh` from
  `@verajs/directives/allow-refresh`. The function is given the URL the browser would go to, and only `true` writes it;
  `allowRefresh(true)` allows any target but a `javascript:` or `data:` one. The element's `http-equiv` is read at each write.
- **`query`** — `route` publishes `@route`; `query` binds state keys to the URL's query string;
  `list` filters, sorts, facets, ranges and pages the elements already inside it and publishes its counts back into state.
  A facet compares the whole attribute (`facets: 'level'` reads `data-level`). Where the attribute holds several values
  parted by spaces, name it in `tokens` instead: with `{ facets: 'level', tokens: 'tag' }`, `data-tag="fruit red"` is
  found by `fruit` and by `red`. Of several values chosen in one facet any one is enough; an item has to pass every facet.
- **`sensors`** — `in-view`, `size`, `pointer`, `scroll-progress`, `swipe`. Every one
  degrades to a readable page when the capability is missing. `in-view` takes `:once` (latch —
  a reveal is not un-revealed) and `:down` (directional latch: only a downward exit resets, so
  the reveal replays on the way back down); `pointer` and `size` take `:viewport` — ambient pointer, and the screen question
  (`data-vd-size="s:viewport"` + `data-vd-show="s.width < 768"`: breakpoints as ordinary
  expressions, no named-band table to define);
  or wire it from JavaScript — `sensors({ pointer: 'p' })` is `<body data-vd-pointer=
  "p:viewport">` said from code, the dual for platforms that cannot author markup. `in-view`'s `:current` suffix
  holds an election among all elements sharing a key — the one MOST in view wins — the key holds the active
  id, `''` when none — which is the scrollspy nav in one attribute per section.
- **`remote`** — `data-vd-fetch` and `data-vd-stream`. The stream is fetch's law at push
  cadence: a live connection opened at activation (`http(s)` URL → server-sent events, with the
  platform's own reconnect; `ws(s)` → WebSocket, with this pack's capped-backoff reconnect —
  the one reconnect loop in the framework), each pushed JSON message a state patch, anything
  else markup swapped into `into`, where it runs with your page's authority. A socket's markup
  is refused (`stream-socket-markup`) unless the page opts in with `remote({ socketMarkup: true })`:
  nothing on a WebSocket names the origin that answered its handshake, so by default its
  messages patch state only. A swap, a fetch's too, never writes into a `<style>` or a `<script>` (`swap-refused-target`). Connections are
  SHARED per URL — five live regions on one
  feed hold one wire. `status` reports `connecting/open/error`; `event: 'score'` names SSE
  events; on a socket, `send: 'outbox'` makes writes to that key transmit (queued until open,
  wire-form-deduped, and a pre-seeded outbox never sends — establishment answers no one), where the page opts in with
  `remote({ socketSend: true })`; without it the stream opens and patches state, and `send` is refused (`stream-socket-send`).
  For `data-vd-fetch`, the answer's `content-type` says what it is: JSON (`application/json`, `text/json`, or any type ending in
  `+json`) patches state, `text/html` swaps a region, and anything else, or no type, is refused (`fetch-not-html`) before
  its body is read, with nothing written. Where there is nothing to show, answer 204: the page stays as it is and
  `status` reads `idle`. A bare 200 with no type, or a `text/plain` "OK", is refused. A `new Response(html)` made by hand, as in a service worker or a test, is
  `text/plain`: give it the header `content-type: text/html`. A server must send an uploaded file with a type from
  its own list, by the file's name, or as `application/octet-stream`: never as `text/html`, and never with a type guessed
  from what is in it. Markup is swapped same-origin only, always — judged by the address that ANSWERED, so a same-origin address
  that redirects to another site is that site's answer. Swapped markup carries your page's
  authority: script in it does not run, but a `<meta http-equiv="refresh">` in it navigates on
  every engine, so escape user content where the server writes the fragment; development warns
  once per element when swapped markup holds one (`remote-swapped-refresh`). With `remote({ headers })` (your own;
  the pack's `x-vera-fetch` does not count), every redirect is refused (`fetch-redirect-refused`),
  so a token never reaches where a redirect points; `remote({ redirects: true })` follows them
  again. A test that mocks `fetch` needs a `url`, a `basic` type and a `content-type` on its `Response`, or a
  served file. Every request carries `x-vera-fetch: 1`, which neither the entry nor `remote({ headers })` can
  change, so a server may rely on it to tell a directive's request from the app's own. That is
  `data-vd-fetch` alone: an event stream (`data-vd-stream`) is a GET that can carry no header, the pack's or yours, so a GET on
  your server must change nothing. **A fetch that runs with nobody acting may only read**: GET or HEAD. A person's acts are `click`,
  `dblclick`, `submit`, `change`, `input`, `keydown`, `keyup`, `pointerdown` and `pointerup`; on any other trigger
  (`load`, `vera:in-view`, an event of your own) a `body` or another `method` is refused (`fetch-auto-send`) unless the
  wiring allows it, for every address or by a rule: `remote({ allowAutoSend: (url) => url.pathname === '/seen' })`. A second
  click sends a second time: it stops the first request here, which the server may already have. `debounce: 250` holds the request until the trigger has been quiet
  that long — filter-as-you-type stops costing one request per keystroke while the local state
  write stays instant. `place: 'append'` or `'prepend'` accumulates instead of replacing —
  existing content is parsed around, never rewritten, so its state and handlers survive; infinite
  scroll is `on` an in-view event + `place: 'append'` + a page key, three existing pieces
  composing — but keep the feed's DEPTH out of `data-vd-query`: an accumulating view's middle
  pages are DOM, not URL, so a shared link would open with holes. A feed shares a POSITION — an
  item fragment (`#id`), or a server cursor the establishment request can start from — and the
  engine warns about the depth-in-URL pun in development. `animate: true` sends the swap through
  the same flip door as `list`:
  the region morphs old-to-new via `startViewTransition` — the leave animation removed content
  never had — and degrades to the instant swap wherever the door refuses (`on: 'load'` is
  establishment and never animates; no support and reduced-motion fall through). To fade the row that went and slide the
  others up, the server names each row by its id, the same in every answer:

  ```html
  <ul id="rows">
    <li style="view-transition-name: row-7; view-transition-class: row">Seven
      <button data-vd-fetch="{ url: '/rows/7', method: 'DELETE', on: 'click', into: '#rows', animate: true }">Delete</button></li>
  </ul>
  ```

  ```css
  ::view-transition-group(.row) { animation-duration: 200ms; }
  ::view-transition-old(.row):only-child { animation: 200ms both row-out; }
  ::view-transition-new(.row):only-child { animation: none; }
  @keyframes row-out { to { opacity: 0; translate: 1rem; } }
  ```

  Write the names on lists of up to 100 rows only: Chromium freezes for seconds on a long list of names, and these are
  there for every transition of the page. A name must be on one element only, or the browser skips the animation.
- **`poll`** — an entry of its own, `@verajs/directives/poll`, handed to the remote pack: a `data-vd-fetch` with `every`
  asks again on its rhythm. A page that never polls does not load it.

  ```js
  import { wireDirectives, expressions, interactions, remote } from '@verajs/directives';
  import { poll } from '@verajs/directives/poll';
  wireDirectives([expressions, interactions, remote({ poll })]);
  ```

  ```html
  <button data-vd-fetch="{ url: '/thread/7', every: '30s 2m 5m', into: '#thread' }">Check now</button>
  <ul id="thread">…</ul>
  ```

  `every` is the waits in order, each a whole number with `ms`, `s`, `m` or `h`. The first call comes after the first wait,
  since the page as served is the first answer; the last wait repeats. A body that differs from the last one starts the
  rhythm again; the same one, a failure, or the very first (it has no other to differ from) steps on to the next wait.
  A tick that brings the last body again leaves the page alone, so a reader keeps their focus and their typing; what the
  element's own trigger brings is always applied. A body that could not be applied, because its target was missing, is not
  tried again until it changes. A tick finds a request already out: it asks nothing and waits the same step again.

  It stops while the page is hidden, while `when` is not true (`when: isOpen`, read from state), and once there has been no
  input for `idle` (`idle: '5m'`; 15 minutes if you leave it out). Coming back starts the rhythm again, and asks at once if
  the first wait has passed. It polls a GET only: any other method is refused (`fetch-poll-method`) and still runs on its
  trigger. With `status`, a tick never writes `loading`, so an indicator does not blink; what it ends
  with (`idle` or `error`) is written. With `cache`, a tick inside the cached time gets the same body, which is no news. Without the module `every` does nothing, and development says so (`fetch-poll-unwired`).
- **`each`** — an entry of its own, `@verajs/directives/each`: `data-vd-each` draws an element for every item of a list.
  See [Lists](#lists).

Motion is its own package, `@verajs/motion`, built on this one: its pieces are wired into the kernel like any
other directive, and nothing here depends on it.

A page whose own state carries image URLs lifts the `style` refusal at wiring:

<!-- recipe -->
```js
import { wireDirectives, expressions, interactions, settled } from '@verajs/directives';

/** Lifted in author code, never in markup: these values are the page's own. */
wireDirectives([expressions, interactions({ allowUrls: true })]);

document.body.innerHTML = `<div data-vd-state="{ hero: 'url(/hero.jpg)' }" data-vd-style="{ 'background-image': hero }"></div>`;
await settled();
if (!document.querySelector('div').style.backgroundImage.includes('hero.jpg')) throw new Error('the lifted value was not written');
```

## Lists

`data-vd-each="todos as todo"` goes on a `<template>` that holds one element, and draws that element once for every item.
The rows stand after the template, which stays in the page. A row's directives read the item by its name, and the state
around the list as they would anywhere.

<!-- recipe -->
```js
import { wireDirectives, expressions, interactions, settled } from '@verajs/directives';
import { each } from '@verajs/directives/each';

wireDirectives([expressions, interactions, each]);

document.body.innerHTML = `
  <ul data-vd-state="{ todos: [{ id: 1, title: 'Milk', done: false }, { id: 2, title: 'Bread', done: false }] }">
    <template data-vd-each="todos as todo" data-vd-each-key="todo.id">
      <li data-vd-class="{ done: todo.done }">
        <input type="checkbox" data-vd-bind-checked="todo.done" data-vd-on-change="{ todo.done: !todo.done }">
        <b data-vd-text="todo.title"></b>
      </li>
    </template>
  </ul>`;
await settled();

const rows = document.querySelectorAll('li');
rows[1].querySelector('input').click();
await settled();
if (rows.length !== 2 || !rows[1].classList.contains('done')) throw new Error('the row did not write its item');
```

- **`data-vd-each-key="todo.id"`** says what tells one item from another. A row then goes where its item goes, with its
  focus and what was typed in it, and only the rows that changed places are moved. Without a key, rows are taken in order.
  A key is text or a number, and `42` and `"42"` are one key. An item with no key, or with the key of one before it, gets
  its row by its place, and development says so (`each-key`). Use the name after `as`, or `item` where there is none.
- **`data-vd-each-index="i"`** names the item's place, from 0. It can be read, not written.
- **`[]` takes the rows away; `null` waits**: what is there stays, for a list that comes from a request.
- **A row may write its item**: `{ todo.done: !todo.done }`, `data-vd-sync="todo.title"`, or the whole item,
  `{ todo: other }`. The list is copied with the new item in it and written, so `persist` saves it and `watch` hears it.
- **A row may have state of its own** (`data-vd-state="{ editing: false }"` on its element), which goes where the row goes.
- **Lists in lists** work: an inner template reads `group.items`, and its rows read `group` too.
- **On a server** the rows are written into the page, each with its key in `data-vera-each`, and the same attribute on the
  template says how many they are. The browser takes over that many as they stand, and leaves what comes after them alone. A
  page that writes such rows itself writes the number too, `<template data-vd-each="todos as todo" data-vera-each="3">`, and
  carries the items in its state as well: they are what the rows read.

The list is read where a key is: `todos`, `group.todos` or `@todos`. It takes no calculation; filter or sort the list
itself. It is refused beside `data-vd-list`, which orders elements that are already written out (`each-with-list`). For
very long lists there is `virtual-list`.

## Writing through a path

`{ cart.total: 0 }` writes a value inside an object, and `{ rows.1.name: 'x' }` one inside a list. What stands at the
first name is copied along the path and written back, so an object you kept is not changed under you, and whatever
compares the old with the new sees it. Every object on the way must be there already, and a list takes only a place it
has; anything else is refused (`key-not-writable`). A last name that is not there yet is added.

## The kernel

`@verajs/directives/core` is the smallest host for directives: it finds `data-vd-*` attributes, wires each to the
directive that claims it, watches for changes, rebuilds an instance when its attribute is edited, and tears it down when
the element leaves, across shadow roots. It carries no grammar, expressions, actions or packs. A directive is `{ name,
init(element, value) }`, and `init` may return `{ destroy() }`; a function wired instead is a connector and receives the
kernel's seams. `observe(root)` watches a further document or shadow root: a shadow root that is already there when its
host is walked is watched on its own, but one attached to a host already on the page is not, and content created in it
activates only once `observe(root)` has been called for it. A closed root is found by itself only when a Vera component
made it: no script can find another's, so the code that made it calls `observe(root)`. `deactivate(root)` tears one down,
`wireDirectives([strict])` turns on strict mode, and `trust(subtree)` lets a subtree activate under it, called before
the first wire or after; a node trusted before it is on the page activates when it is inserted. Content inside
`data-vd-untrusted` never activates, including an element moved into a shadow root under it. A directive moved into
another watched tree is torn down and set up there once; a reorder within its tree restarts nothing.
In the kernel, an element whose old parent left the document in the same task is not restarted (the old tree can't
be read then); the engine restarts it.

**One kernel per page, by construction.** A pack never contains the kernel: the page imports it once and wires packs
into it, and a browser evaluates a module once per URL. A second kernel on one page (a one-tag standalone beside the
modular files, or two copies of the package) shares nothing with the first; development warns about it once, at the
later kernel's first wiring (`kernel-twice`), and production carries none of that check.

**The kernel beside the full engine** (`@verajs/directives/core` with motion, and `@verajs/directives`): both read
`data-vd-*`, and each runs only the names wired into it. The engine asks the page before it reports a name it does not
know, so one the kernel runs is not an `unknown-directive`; a name nobody runs is reported once the page has loaded.
Wire the kernel first: read the other way round, a `directiveLoader` is asked to fetch the kernel's names too. Two cases
are still reported although the directive runs: a kernel wired after the page has loaded, and one that cannot answer (a
release before this one, or the kernel inside `@verajs/motion/starter` and `starter-lite`).

**A widget that bundles its own kernel takes a namespace.** `namespace('acme')`, called before wiring, makes that copy
read `data-acme-vd-*` instead of `data-vd-*`, so it and the page's kernel never activate each other's elements:

```js
import { namespace, wireDirectives } from '@verajs/directives/core';
namespace('acme');                 // before anything is wired
wireDirectives([{ name: 'tip', init: (element, value) => { element.title = value; } }]);
```

```html
<div data-acme-vd-tip="Hello">…</div>
```

The name is lowercase letters, digits and inner dashes, with no `vd` segment (`data-vd-vd-x` would read as the default
kernel's directive `vd-x`); a late call or another name is refused, and development says so
(`kernel-namespace-refused`). `data-vd-untrusted` is never namespaced: it switches off every kernel's directives under
it. Two kernels in different namespaces are not reported as two kernels; two in the same one still are.
A namespace covers the directives wired into that kernel, such as your own or `@verajs/motion`'s host; the full engine's packs
(`/interactions`, `/sensors`, `/remote`, `/query`) still read `data-vd-*` until they move onto the kernel.

## Actions — the escape hatch

The value grammar is bounded on purpose: no `eval`, no `Function`, no inline JavaScript. For the
last one percent, register a named function and invoke it from a handler:

```js
wireActions({ checkout: (ctx, event) => api.checkout(ctx.get('cart')) });
```
```html
<button data-vd-on-click="{ res: checkout() }">Buy</button>
```

The attribute names a function and never contains one; `describeActions()` enumerates every one a
page can reach; and actions run only while a handler is firing, so a reflection cannot fire one on
every render.

## Server rendering

`wire([directives])` is correct in a browser **and** under `@verajs/ssr` — the connector picks its
insert point per runtime. Reflections are evaluated into the markup server-side, so a `show` that
resolves false arrives already hidden and the client's first pass changes nothing. Guard your
*renderer* wiring for SSR, never your directives wiring.

## Diagnostics

Every refusal is recorded rather than thrown: `rejections(el?)` returns
`{ element, directive, code, message, fix }`. Production keeps the element, directive and code and
drops the prose, so a code is the stable thing to match on — `diagnostics.json` in this package maps
all of them to their sentences, and is what a tool or an editor should read.

`describeDirectives()` returns the live vocabulary, so build a picker from it rather than a
hand-written list.

## Tooling surface (no stability promise)

These exports are read by this repository's own tests from the built bundles, where a source import
cannot reach. They are data and parsers, not a way to wire anything: read by Vera's own tools, they may change in any
patch: `SENSOR_SUFFIXES` from `/sensors` (the sensor key grammar) and `parseValue` from the root (the attribute value
grammar).

## Documentation

The complete API, the value classes and the directive-authoring contract are in `llms.txt` at the
repository root, whose examples are executed by the test suite.
