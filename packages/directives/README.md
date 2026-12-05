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

## Size

Enrolled per ENTRY rather than as one number, because one number would mislead: the root bundle
re-exports every pack, while a typical app wires the engine plus expressions and interactions, and
an app using motion pays more than everything else combined.

| entry | gzip | what it is |
| --- | --- | --- |
| `@verajs/directives/core` | <!--size:directives.gzip.bytes-->6 667 B<!--/size:directives.gzip.bytes--> | the engine — registry, activation, context, delegation (core external) |
| `@verajs/directives/standalone` | <!--size:directives-standalone.gzip.bytes-->12 741 B<!--/size:directives-standalone.gzip.bytes--> | the engine with its own store, for a page running no vera |
| `@verajs/directives/kernel` | <!--size:directives-kernel.gzip.bytes-->1 976 B<!--/size:directives-kernel.gzip.bytes--> | the kernel alone: find, wire, watch, rebuild, tear down |
| `@verajs/directives/expressions` | <!--size:directives-expressions.gzip.bytes-->2 452 B<!--/size:directives-expressions.gzip.bytes--> | arithmetic, comparisons, calls |
| `@verajs/directives/interactions` | <!--size:directives-interactions.gzip.bytes-->4 214 B<!--/size:directives-interactions.gzip.bytes--> | events, reflections, state |
| `@verajs/directives/query` | <!--size:directives-query.gzip.bytes-->3 257 B<!--/size:directives-query.gzip.bytes--> | `route`, `query`, `list` |
| `@verajs/directives/sensors` | <!--size:directives-sensors.gzip.bytes-->3 203 B<!--/size:directives-sensors.gzip.bytes--> | environment → state |
| `@verajs/directives/remote` | <!--size:directives-remote.gzip.bytes-->3 916 B<!--/size:directives-remote.gzip.bytes--> | server-driven interactions |
| `@verajs/directives/motion` | <!--size:directives-motion.gzip.bytes-->27 575 B<!--/size:directives-motion.gzip.bytes--> | presets, paint, path, sequence, split |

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

**Two object keys are refused, in every `data-vd-*` value and in motion's attribute.** `__proto__`
is refused by name: it is the one key with accessor semantics on assignment, so a carrier that
copied it would have its prototype replaced rather than gaining a property — reads then resolve
through the injection while `Object.keys` shows nothing. `constructor` and `prototype` remain legal
KEYS (ordinary own properties on the null-prototype objects the grammar builds) and remain refused
as PATH SEGMENTS, where `a.constructor.constructor` is the classic escape. A key repeated in one
object — `{ a: 1, a: 2 }` — is refused rather than resolved to the last value, for the same reason
a malformed keyframe is: choosing a winner is the engine guessing at an intent nobody wrote.

**Exit transitions for `show` are CSS now, not a feature.** An element leaving the page used to
need a JS grace period so its transition could finish before `hidden` landed; the platform closed
that gap, so this pack deliberately ships nothing for it. The whole recipe:

```css
nav[data-vd-show] {
  transition: opacity 0.3s, translate 0.3s, display 0.3s allow-discrete;
  opacity: 1;
}
nav[data-vd-show][hidden] {          /* leaving: transition runs, THEN display flips */
  display: none; opacity: 0; translate: 0 -8px;
}
@starting-style {                     /* entering: the frame it appears from */
  nav[data-vd-show] { opacity: 0; translate: 0 -8px; }
}
```

`transition-behavior: allow-discrete` lets `display` participate in the transition (it flips at
the end when leaving, at the start when entering), and `@starting-style` gives an appearing
element a first frame to transition from. Engines without them show and hide instantly — the
designed page.

## The packs

- **`expressions`** — the value tier. Without it a value is a literal or a state path; with it,
  arithmetic, comparisons, ternaries and a small allowlist of calls. `compileExpression(source)` is the
  same compiler, for code: it returns a function that takes `read(segments, global)` (a state path split on `.`, and whether it
  began with `@`) and returns the value.
- **`interactions`** — `state`, the `on-*` event family, `show`, `class`, `style`, `bind-*`, `sync`,
  `text`, `every`, `watch`, `focus-*`, `scroll-*`, `persist`, `copy`, `doc-class`, `init`.
  A `bind-*` to a navigation, script or fetch sink (`href`, `xlink:href`, `src`, `srcdoc`, `on*` and the rest), to `to`, `from`, `by` or `values`
  (an SVG animation's; by name, so on any element), or to another directive's attribute (`data-vd-*`, in any namespace: `data-foo-vd-bar` is
  refused whether or not a kernel of that namespace is on the page), is refused in upper or lower case, whatever the value, and so are
  `http-equiv`, `sandbox`, a `type` on every `<script>`, and a `content` on an element with an `http-equiv`. `text` is refused on a `<script>` (a JSON data block too), a `<style>` (an SVG one too), `<iframe>`,
  `<noscript>`, `<xmp>`, `<noembed>`, `<noframes>` and `<plaintext>`. Write those in markup, or in a component's template, which
  follows the renderer's rules. In an XML document another prefix for the xlink namespace (`xl:href`) is not known to these rules, nor to the renderer's.
- **`query`** — `route` publishes `@route`; `query` binds state keys to the URL's query string;
  `list` filters, sorts, facets, ranges and pages the elements already inside it and publishes its counts back into state.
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
  else markup swapped into `into`, where it runs with your page's authority. Connections are
  SHARED per URL — five live regions on one
  feed hold one wire. `status` reports `connecting/open/error`; `event: 'score'` names SSE
  events; on a socket, `send: 'outbox'` makes writes to that key transmit (queued until open,
  wire-form-deduped, and a pre-seeded outbox never sends — establishment answers no one).
  For `data-vd-fetch`: a JSON response patches state; a markup response swaps a region,
  same-origin only, always. `debounce: 250` holds the request until the trigger has been quiet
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
  establishment and never animates; no support and reduced-motion fall through).
- **`motion`** — one `data-vd-motion` attribute taking a preset or an object of two halves:
  animated properties inside `keyframes`, settings outside it. That is also what makes `%`
  unambiguous — inside `keyframes` it is progress along the animation, outside it a position on the
  screen.

  ```html
  <div data-vd-motion="fade-up">…</div>   <!-- needs wireDirectives([motion, presets]) -->

  <div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 40px, 100% 0px' },
                         scroll: '70%, 50%' }">…</div>

  <div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, scroll: '50%', play: 0.6 }">…</div>
  ```

  Keyframes are `'progress value'` pairs, and three rules cover everything else the grammar does
  with them. **A lone value is the end**, and a list of lone values is a sequence spread evenly —
  `'0, 1'` is `'0% 0, 100% 1'`, `'0, 1, 0, 1'` is 0%/33.333%/66.667%/100% — until one explicit
  position appears anywhere, which turns the spreading off. **A missing `0%` or `100%` frame comes
  from the element's own value, exactly like CSS `@keyframes`** — which is what makes the lone value
  work at all: `opacity: '0.2'` is a single frame at 100%, animated to from wherever the element
  already is. If you want the value held instead, write the stop: `'0% 0, 50% 0, 80% 1'`.

  **One exception applies today and is being reviewed.** Properties that share an easing compile
  into a single `@keyframes` rule, and every stop in that rule lists all of them — so a property
  stopping short of an end takes its own first or last value there, rather than the element's,
  whenever another property in the same group reaches that end. `{ opacity: '0.2' }` animates;
  `{ opacity: '0.2', scale: '0, 1' }` pins opacity at `0.2` from 0% and it never moves. Two lone
  values together (`{ opacity: '0.2', scale: '0.5' }`) are fine, because neither reaches an end.
  **Writing the stop is exact in every case** — `opacity: '0% 1, 100% 0.2'` — and is the form to
  reach for when a property animates alongside others.

  **One
  malformed entry refuses that whole property by name** — the element's other properties still
  animate, and the survivors are never re-timed around the hole, because choosing a re-timing would
  be the engine guessing at an animation the author never wrote. **A list over 256 stops is refused
  whole** for the same reason: truncating it would silently animate to the wrong end value.

  **`scroll` names where the animation begins and ends. Scrubbing spreads it across that span;
  playing runs it at each end.** Without `play` it tracks scroll position; with `play` (in seconds)
  crossing a threshold runs the keyframes over time — one `scroll` half is a line crossed both ways,
  two halves are an entrance and an exit, and `run-once` latches after the first play.

  The settings are the half worth knowing about, because three of them — `transform-origin`,
  `perspective` and `will-change` — are real CSS property names that do NOT animate here. They
  configure the animation, so they live outside `keyframes` with `scroll`, `pointer`, `play`,
  `ease`, `anchor`, `inertia`, `stagger`, `when`, `run-once`, `pin` and `progress` —
  **`anchor` measures against another element**: `anchor: '#section'` finds it with
  `querySelector`, `anchor: 'closest(.card)'` is `Element.closest` — the element ITSELF if it
  matches, else its nearest matching ancestor, stopping at a shadow boundary — and
  `anchor: 'self'` is the element's own transit. Reach for `closest()` in repeated markup — with a
  plain selector, every copy of a card resolves to whichever one the document puts first. A selector
  LIST is refused for the plain form and allowed inside `closest()`, because `querySelector('.a, .b')
  ` silently means "whichever comes first in the document" while `closest('.a, .b')` honestly means
  "the nearest ancestor matching either" —
  `pointer: 'x' | 'y' | 'distance'` (chainable, `'x, scroll'`) drives the same timeline by
  pointer position, resting at the finished pose where no fine pointer exists. Put one in the wrong half and it is refused by
  name with the move spelled out, in both directions.

  **Presets are a pack, and ours is an example rather than the list.** A preset is a motion value
  with a name — `keyframes` plus any settings — so a project can encode its whole house style under
  one word. `presets` is a dual, like `motion`: bare for the shipped ten, called for your own.

  ```js
  wireDirectives([motion, presets({
    'hero-in': { keyframes: { opacity: '0% 0, 100% 1' }, ease: 'out-cubic', inertia: 0.4 },
  })]);
  ```

  `presets(table)` **merges** over the shipped ten, yours winning key by key — so redefining
  `fade-up` keeps the other nine — and it builds a safe lookup for you, since a bare `TABLE[name]`
  answers `Object.prototype.constructor` for `"constructor"` and preset names are attribute text.
  Wire one or the other, never both: the chain answers from the first resolver, so `presets` beside
  `presets(table)` means your overrides silently never apply, and it is refused.

  A preset expands before every other key is read, so an explicit key on the element always wins —
  `{ preset: 'hero-in', inertia: 0.9 }` is `hero-in` with your inertia, whichever order you write
  the two in.

  To inherit nothing, use `motionExtension` — which is also how a module adds animatable properties,
  new settings, or hooks a lifecycle point:

  ```js
  motionExtension({ on: 'preset', fn: (name) => resolve(name) });          // your own resolver
  motionExtension({ key: 'letter-spacing', category: 'text', /* … */ });   // a new property
  motionExtension({ key: 'hero-delay', type: 'number', min: 0, max: 10 }); // a new setting
  motionExtension({ on: 'release', fn: (node) => cache.delete(node) });    // per-element cleanup
  ```

  Keys **replace** with a `motion-vocabulary-replaced` warning; inserts (`preset`, `easing`,
  `prepare`, `release`, `teardown`, `forget`) **chain**, first answer winning.

  **Turning motion off and on.** `disableMotion()` stops every region's work and leaves each element at its designed
  resting state; `enableMotion()` activates every element again exactly as a fresh load would, so its rules and marks
  come back and whether it rides the browser's own scroll timeline is decided again against the page as it is now. A
  run-once element that already ran stays latched. The visitor's reduced-motion setting goes through the same two
  paths when it changes live; once either function is called, the page stops following that setting.

<!-- recipe -->
```js
import { wireDirectives, motion, presets, disableMotion, enableMotion, settled } from '@verajs/directives';

wireDirectives([motion, presets]);
document.body.innerHTML = '<div data-vd-motion="fade-up">Hello</div>';
await settled();

disableMotion(); // every element rests at its designed state
enableMotion(); // every element activates again, as on a fresh load
await settled();
```

## The kernel

`@verajs/directives/kernel` is the smallest host for directives: it finds `data-vd-*` attributes, wires each to the
directive that claims it, watches for changes, rebuilds an instance when its attribute is edited, and tears it down when
the element leaves, across shadow roots. It carries no grammar, expressions, actions or packs. A directive is `{ name,
init(element, value) }`, and `init` may return `{ destroy() }`; a function wired instead is a connector and receives the
kernel's seams. `observe(root)` watches a further document or shadow root: a shadow root that is already there when its
host is walked is watched on its own, but one attached to a host already on the page is not, and content created in it
activates only once `observe(root)` has been called for it. `deactivate(root)` tears one down,
`wireDirectives([strict])` turns on strict mode, and `trust(subtree)` lets a subtree activate under it, called before
the first wire or after; a node trusted before it is on the page activates when it is inserted. Content inside
`data-vd-untrusted` never activates, including an element moved into a shadow root under it.

**One kernel per page, by construction.** A pack never contains the kernel: the page imports it once and wires packs
into it, and a browser evaluates a module once per URL. A second kernel on one page (a one-tag standalone beside the
modular files, or two copies of the package) shares nothing with the first; development warns about it once, at the
later kernel's first wiring (`kernel-twice`), and production carries none of that check.

**A widget that bundles its own kernel takes a namespace.** `namespace('acme')`, called before wiring, makes that copy
read `data-acme-vd-*` instead of `data-vd-*`, so it and the page's kernel never activate each other's elements:

```js
import { namespace, wireDirectives } from '@verajs/directives/kernel';
namespace('acme');                 // before anything is wired
wireDirectives([motion, transition]);
```

```html
<div data-acme-vd-motion="fade-up">…</div>
```

The name is lowercase letters, digits and inner dashes, with no `vd` segment (`data-vd-vd-x` would read as the default
kernel's directive `vd-x`); a late call or another name is refused, and development says so
(`kernel-namespace-refused`). `data-vd-untrusted` is never namespaced: it switches off every kernel's directives under
it. Two kernels in different namespaces are not reported as two kernels; two in the same one still are.
A namespace covers the directives wired into that kernel, such as the lean motion host; the full engine's packs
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

These exports are read by this repository's own tools and tests from the built bundles, where a
source import cannot reach. They are data and parsers, not a way to wire anything: read by Vera's own tools, they may change
in any patch: `paintRows`, `pathRows` and `sequenceRows` (the vocabulary tables the diagnostics
generator reads), `keyframeRegistry`, `writePath`, `parseMeasure`, `EVENTS`, `MOTION_ATTR` and `PRESETS`
from `/motion`; `SENSOR_SUFFIXES` from `/sensors` (the sensor key grammar); and `parseValue` from the
root (the attribute value grammar).

## Documentation

The complete API, the value classes and the directive-authoring contract are in `llms.txt` at the
repository root, whose examples are executed by the test suite.
