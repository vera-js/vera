# @verajs/renderer

The DOM renderer for VeraJS — <!--size:renderer.gzip-->6.68 KB<!--/size:renderer.gzip--> gzipped,
no dependencies, no build step required.

Tagged templates parse once and clone; every render after the first walks only the value slots, so
updates touch the DOM and nothing else. Lists are keyed by value, not by directive. Server-rendered
pages hydrate through a separate entry that non-SSR apps never download.

```sh
npm i @verajs/core @verajs/renderer
```

## Quick start

`wire([renderer])` is the only wiring. Core's `html` tag already produces the shape this accepts, so
there is no second call to make.

<!-- recipe -->
```js
import { init, createStore, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

customElements.define(
  'click-counter',
  class extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ count: 0 });
        return () => html`<button @click=${() => state.count++}>Clicked ${state.count} times</button>`;
      });
    }
  }
);

document.body.append(document.createElement('click-counter'));
```

Without it, core has no renderer at all: a component warns once (in every build) and puts
nothing on the page. `@event`, `.prop` and `?bool` bindings are the first things to go missing.

**One renderer serves one core.** A renderer connects to the core whose `wire` it was last handed. On
a CDN page with two apps that load DIFFERENT copies of core (two versions) but the SAME renderer
URL, the second app's `wire([renderer])` takes the renderer over, and the first app's renders lose
their tracking. The renderer says so when it happens — `[vera] renderer-two-cores` (the code's entry
at `verajs.dev/e/renderer-two-cores` explains it). Give each app its own renderer URL beside its own core,
or share one core between them. (Under a bundler, or two apps on the same core URL, there is one
core and nothing to do.)

### `renderInto(result, container)`

The same write, called directly — no reactivity, no lifecycle, no custom element. `wire([renderer])`
registers exactly this function, so every component's render ends up here; calling it yourself is how
you draw into a plain node, which is the incremental-adoption path and the way to test a template
without spinning up an element.

```js
import { renderInto } from '@verajs/renderer';
import { html } from '@verajs/core';

renderInto(html`<p>${count}</p>`, document.querySelector('#app'));
```

It **owns its own range and nothing else**: the first call anchors a root part between two markers
it appends, later calls with the same container reuse that part and walk only the value slots, and
content before and after that range stays — whatever was already in the container, and whatever other
code (a script, a browser extension) appends to it later, survives every re-render, a template swap
included. It is not reactive — call it again to update, or use a component and let a store do it.

**A component's shadow root is different: by default its template owns it** (`foreignNodes: 'drop'`). Foreign nodes
— nodes placed in a component's root by anything other than its own template — are left alone by an ordinary
re-render, and cleared with everything else when the template changes (a different template, text, a list, nothing);
development says so the first time. The root then needs no marker comments, which makes every shadow component
cheaper to create. A component that must keep what something else puts in its root says
`init({ host: this, shadow: 'open', foreignNodes: 'preserve' }, setup)`; `wire([renderer({ foreignNodes: 'preserve' })])`
makes that every component's default. Either way it covers component roots only: a container handed to `renderInto`
(`document.body`, `#app`) always keeps foreign nodes, as above. A shadow root that already holds something at its first
render (a server's declarative root, styles' `<style>` fallback) keeps its markers too. Light-DOM component roots are
not affected yet. One corner: a `hold()` at an owned root parks the root's whole content with the branch it parks, so
a foreign node there goes away with that branch and comes back with it rather than being dropped — as with a plain
element whose whole content is one binding.

It was named `render` until 0.2.0, which collided with core's `render` of the time — a different function, with
a different arity, that declared a *reactive* template and committed a component's setup (a setup now returns its
render instead). Both were public and both were documented, so a reader who knew one misread the other.

## Bindings

| Written | Means |
| --- | --- |
| `<p>${value}</p>` | child content — see [Values](#values) |
| `<p title=${value}>` | attribute. `null`/`undefined` **remove** it |
| `<p class="a ${b} ${c}">` | attribute built from several expressions and the static text between them |
| `<x-item .item=${value}>` | property assignment, uncoerced — objects, arrays, functions |
| `<p ?hidden=${value}>` | boolean attribute, present when truthy |
| `<input !checked=${value}>` | property written from the **live DOM** rather than from what the binding last wrote — see below |
| `<button @click=${fn}>` | event listener. An object with a `handleEvent` method works too — `addEventListener` takes both |
| `<button onClick=${fn}>` | the same thing, React-style. Strictly `on` + a capital. A STATIC `onclick="…"` stays a plain attribute (yours, greppable); a BOUND `onclick=${…}` runs its value as code, so it is **refused** — in templates, in spread and on the server alike |
| `<input ${fn}>` | element ref: a function is called with the element |
| `<input ${obj}>` | element ref: an object gets the element assigned to `.value`, so core's `signal()` works here |
| `<input ${spread(props)}>` | names resolved at runtime — see [`/spread`](#verajsrendererspread) |

**A name written twice in one tag, a static among them: the first one wins, as in HTML** (compared by ASCII case, so
`onClick` is `onclick`). A binding after a static of its name (`<p class="a" class=${x}>`) or `onClick=${fn}` after a
static `onclick="…"` no longer applies, and a static after a binding of its name is dropped. **Two bindings of one
name both write, in order, so the last wins** (`title=${a} title=${b}` renders `b`, development says `duplicate-binding`).
The server serves the same, and development names each dropped one (`duplicate-attribute`). Put a static part and a value in one attribute: `class="a ${x}"`.
A sigil keeps its sigil in its name: `.value` is not `value`, and two `@click`s are two listeners.

A ref runs once per **distinct value**, not once per render — and **after its render pass**, once the
pass's DOM exists: the element is inserted, a custom element is upgraded, and it belongs to its own
document, so a ref can measure it, focus it, or read its window. Within a pass, refs run in commit order
— document pre-order, so an element's ref runs before the refs inside it and before its next sibling's —
after the pass's `<select>` values are set; a
ref replaced or removed before its turn is handed nothing. A ref runs **untracked**: what it reads never
subscribes the component that rendered it — a ref captures an element, it is not a dependency.

**Replacing a ref tells the old one first.** Changing `${a}` to `${b}` calls `a(null)` at once and hands `b`
the element after the pass; changing it to `${null}` calls `a(null)`. A `{ value }` ref is emptied the same way.
A value that applies itself (`_$apply$`, such as a spread) is never written to — it owns its own lifecycle,
so a position switching from a spread to a ref leaves the spread's keys as they were.

**A ref is released when its subtree is rendered away, and not when its component is removed from
the document.** Toggling `${show ? html`<i ${box}>` : 'gone'}` sets `box.value` back to `null` (and
calls a function ref with `null`); removing the whole component leaves `box.value` pointing at the
element, now detached. That is deliberate rather than an oversight: here a disconnect is not a
destruction — moving a node between parents fires one, and the component re-renders on reconnect —
so releasing would blank every ref for the frame it takes a move to complete. Guard with
`box.value?.isConnected` if you need to know, and note that a ref created inside the component (the
way every example writes it) becomes garbage along with it either way.

An event handler is called with the element as `this`, and the listener is registered once — swapping
the handler across renders never touches the DOM, so there is no add/remove churn and no way to end
up with two. `undefined`, `null` and `false` all mean *no handler*, so `@click=${enabled && onClick}`
binds conditionally without a ternary. Anything else that cannot listen — a string, a number, an
object with no `handleEvent` — is inert, and **development names it at the binding**: a listener is
only ever called when a user clicks, so left unchecked the mistake surfaces at a point where nothing
on the stack says where the value came from.

**A handler never subscribes the hook that happens to be running.** An effect that fires an event
synchronously — `button.click()`, `input.focus()`, `dispatchEvent` — runs the handler inside itself, and
the handler's reads used to subscribe that effect: a handler doing `state.count++` re-ran the effect on
every later click. Every listener Vera binds — `@event`, spread's `@event` key, `data-vd-on-*` — runs
untracked. A listener you add yourself with `addEventListener` is outside Vera: fired synchronously from
inside a hook it still tracks, so read through `untrack()` there.

### `!name` — a live property

Every other binding skips a write when the value matches what it last wrote. That is what keeps a
field someone has typed into, and it is exactly wrong for a control whose DOM state changes as a
**side effect of interacting with a sibling**:

```js
html`<input type="radio" name="pick" !checked=${state.picked === 'one'} />
     <input type="radio" name="pick" !checked=${state.picked === 'two'} />`
```

Clicking the second radio unchecks the first *in the DOM*, with no event on it. With `.checked` the
first binding still says `true`, still matches what it committed, and never writes again — the model
and the page diverge and no amount of re-rendering reconciles them. A `<select>`'s options are the
same shape.

A `<select>`'s selection is controlled however it is spelled — `.value`, `!value` or `.selectedIndex`, written
in the template or as a `spread()` key. Every binding on a select is committed when the render pass ends, so
its options exist whether they are static, a list, a nested template or a keyed list; the selection is re-asserted
on every render (its options can move under an unchanged value) and written only when the select holds a different
one (the write resets every option, so skipping it is what keeps a table with a select per row fast). On a
`<select multiple>`, `value` and `selectedIndex` each control ONE selection and a selection the user adds is kept;
bind `?selected=${…}` on each `<option>` to control every one. Development says so.

A spread waits for the options too, whole. So on a `<select>`, and only there, a render in the browser lets a spread's keys win over the
bindings after it in the same tag (`<select ${spread({ id: 'a' })} id=${'b'}>` has the id `a`), where the server gives the later one. Put
the spread last in the tag, or the key in its bag, and both agree.

It is deliberately narrow, and it is a **property** binding only:

- **Not for text inputs.** Bind those with `.value` and let a person's typing stand. `!value` exists
  and is authoritative, which is precisely why it is not the default.
- **Not offered for attributes or booleans.** Nothing changes those behind the renderer's back, so
  there is nothing to re-read.
- **On a component it is delivered**, exactly as `.name` is: compared against the component's current
  value on every render and, on a difference, handed to it — a running component re-renders. An equal
  value costs one read and renders nothing.
- **It yields during hydration — for a control's user state.** A click that happened before the bundle
  landed had no handler to report it, so adoption records `checked`, `selected`, `open`, and `value` on an
  `input`, `textarea`, `select` or `option`, without writing; live semantics resume on the first state-driven
  render. Any other `!name`, and `value` on any other element, is written on adoption (`!indeterminate`, which no markup can carry), and on a component delivered.

`spread({ '!checked': … })` means the same thing, and `@verajs/ssr` serializes it exactly as
`.checked` — a server has nothing to re-read.

Bindings inside comments are not supported — the value is consumed and ignored. A **dynamic tag
name** is a binding a template cannot express either, and has its own entry:
[`/tag`](#verajsrenderertag).

## Values

What a child position does with each kind of value. These match lit-html exactly, `null` and
`undefined` included.

| Value | Renders |
| --- | --- |
| string, number, `0` | as text |
| `true`, `false` | as text — **and development says so**; see below |
| `null`, `undefined` | nothing |
| a template result | the template, updated in place while its shape holds |
| an array or iterable | each entry in order; key them with `keyed()` |
| a DOM node or fragment | itself, moved into place |
| anything else | `String(value)` |

Strings render as **text**, always. There is no path by which an interpolated value becomes markup
— see [Trusted HTML](#trusted-html-and-why-there-is-no-unsafehtml).

**An element whose whole content is one `${…}` belongs to that value.** `<ul>${rows}</ul>` renders its rows
straight into the `<ul>` with no marker nodes at all, so nodes added to that `<ul>` by other code are removed when
the value changes. Anywhere else a position is bracketed by two empty comments, and what sits outside them is
left alone. A custom element is never owned this way — a light-DOM component renders into its own children, so a
`${…}` inside `<my-panel>` keeps its markers and the two coexist.

### A boolean child renders the word, and JSX is the exception

`${items.length > 0 && html\`…\`}` is the ordinary conditional idiom, and when the test fails the
whole expression is `false` — which renders the text **"false"** on the page. The value is
legitimate and nothing throws, so **development names it** at the binding rather than leaving it to
be found by looking at the page. Write the form that renders nothing:

```js
html`<p>${cond ? html`<em>yes</em>` : null}</p>`     // or: ${(cond && html`…`) || null}
```

**In JSX the same code needs no change** — `@verajs/jsx` compiles a boolean child away, which is
React's rule and where React expectations live. That is the **one** value semantic on which JSX and
a hand-written template differ, and this warning is what meets JSX-shaped code pasted into a
template. `0` still renders in both, exactly as in React: the rule is about booleans, not falsiness.

### A template committed into the wrong namespace is named

An `<svg>` draws SVG content and its three HTML integration points — `<foreignObject>`, `<desc>`
and `<title>` — and nothing else. A template written `` html`…` ``
and handed across a function boundary into one is still HTML — `<path>` parsed as HTML is an
`HTMLUnknownElement` with the right tag name and no geometry, so a whole set of icons can vanish
with nothing to search for:

```js
const Frame = (children) => html`<svg viewBox="0 0 24 24">${children}</svg>`;
Frame(html`<path d="M0 0h24" />`);   // silent: nothing draws
Frame(svg`<path d="M0 0h24" />`);    // the fix — the tag is chosen where the template is WRITTEN
```

The tag is right where it was written and the call site cannot know the destination — lit-html
behaves the same way. **Wire `@verajs/renderer/namespaces`** and the renderer corrects it: an
`` html`…` `` template is then parsed in the namespace of the position it lands in, so the first line
above draws too (see [below](#verajsrenderernamespaces--a-template-parsed-where-it-lands)).
Without it, **development names it**, once per host namespace, host name, content namespace and tag. HTML content gets both remedies: `` svg`…` `` when the element was
meant to be SVG, and an HTML island (`<foreignObject>` in SVG, `<mtext>` in MathML) when it is
genuinely HTML. Tagging a custom element `` svg`…` `` would silence the message and leave the
element permanently un-upgraded, since custom-element upgrade is spec-gated on the HTML namespace.

The rule is a namespace MISMATCH, so MathML committed into an `<svg>` and SVG committed into a
`<math>` are named by it too — with their own advice, since the template's tag is already right
there and only the destination is wrong. It is silent where the content is correct: inside
`<foreignObject>`, `<desc>` and `<title>`, inside MathML's token elements, inside
`<annotation-xml>` carrying an HTML `encoding` — or `image/svg+xml`, MathML's own registered
spelling for an SVG annotation — as an ATTRIBUTE, the only form the parser reads (an `.encoding`
property is named), for an `<svg>` in any `<annotation-xml>`, where the parser itself puts one, and
for `<style>`/`<script>`, which never draw — an HTML `<style>` inside an `<svg>` applies its rules
perfectly well.

**In JSX this cannot happen** unless it is switched off: `@verajs/jsx` wires
`@verajs/renderer/namespaces` from every file it compiles (not with `inject: false` or
`namespaces: false`, which leave it to you), so `<Frame><path /></Frame>` works. The message is what meets a hand-written template when
the module is not wired, or a template built before it was — the message names that too.

The whole check folds away in production — no code and no strings.

A DOM node renders as itself, which is how a template holds something another library owns:

```js
const chart = document.createElement('canvas');
new Chart(chart, config);

renderInto(html`<figure>${chart}<figcaption>${title}</figcaption></figure>`, host);
```

## Lists — `keyed()`

```js
import { renderInto } from '@verajs/renderer';
import { keyed } from '@verajs/renderer/keyed';

renderInto(html`<ul>${rows.map((row) => keyed(row.id, html`<li>${row.label}</li>`))}</ul>`, host);
```

`keyed(key, result)` tags a result with its identity, so a reorder **moves** the existing elements
instead of rebuilding them — form state, scroll position and running animations survive. Focus does
not survive a MOVE: the platform blurs any node that is re-inserted, framework or not (pinned in the
browser suite), so only the elements that actually moved lose it.
It is its own entry because most apps never reorder a list, and the algorithm that makes reordering
cheap is <!--size:keyed.gzip-->2.69 KB<!--/size:keyed.gzip--> gzipped they would otherwise carry. Importing `keyed` is the whole installation:
nothing registers, and there is no `wire()` call — the marker stamps each result with the strategy
that understands it, so a list always names its own reconciler and two strategies cannot disagree
about one. Lit splits `repeat` out for the same reason; the difference is that this one arrives on
the values rather than through a directive protocol.

**Keep it on the same version as `@verajs/renderer`.** It reaches the renderer through a handful of
two-character members that are exempt from property mangling, and nothing checks that both sides
agree about them — a `keyed` bundle paired with a different renderer release fails at runtime rather
than at install. Both ship from this package and bump together, so a single version range covers it;
the trap is pinning one and floating the other. `@verajs/renderer/spread` carries the same rule for
the same reason.

**It is additive, not a substitute.** Unlike `/profiler`, this entry imports nothing
at all — it reaches whatever renderer is present through a handful of mangling-exempt members — so
it is safe alongside any of them, `/hydrate` included.

<!-- D28, 2026-11-12: the full-renderer requirement below lives HERE while lists is unreleased; llms.txt documents no
automatic lists yet, and its lists section must carry the same sentence when lists is released. -->
**Experimental: automatic `.map`, `lists` and `createSelector`.** With `lists` wired —
`wire([renderer, lists])` — a plain `state.rows.map((row) => html`…`)` over a store array inside a render is a keyed
list whose rows track themselves: a field write re-renders that one row, and pushes, removals and swaps touch only what
moved. Rows are keyed by an item's own `id`, else by the item itself. `lists` needs the FULL renderer: wired beside a
bare `{ on: 'render', fn: renderInto }` its rows cannot commit themselves, so every row's change re-renders the parent,
and development says so once (`lists-no-renderer`). `createSelector(() => state.selected)` returns
`isSelected(key)`, which re-renders only the old and the new key's rows on a change. Without `lists` wired, development says so once
(`lists-unwired`) when such a `.map` returns unkeyed templates, since rows are then matched by position (rows from
`keyed()`, or JSX's `key={id}`, are matched by key and say nothing); to match by position on purpose, map a plain copy,
`[...state.rows].map(…)`. The copy still TRACKS — spreading reads every index, so the render
re-runs on any item change — it opts out of keying, not of reactivity. **Hydrated, an automatic list adopts the server's rows**
(their nodes, and a component row's element) instead of rebuilding them; a component row is handed its `.item` AFTER it
upgrades — its first render may see `undefined`, so read it as `this.item?.label`. Not released; the design is still
being measured. **A hidden list is released when the render that hid it returns**: a component's render, or a row's
own render for a list nested in a row. A `.map` inside your own render-priority hook (`effect(fn, { priority: 50 })`) is a list too,
but one it hides is released only when that hook is torn down.

**A list is keyed because `keyed()` marked it, not because its results have a `key` property.**
Setting `.key` by hand no longer makes a list keyed — the marker is what carries the algorithm, so
it is what the renderer looks for, on the client and when adopting server markup alike.

**Key every item in a list, or none of them.** A list is keyed when its first item is, and an
unkeyed item in a keyed list has no identity to match on.

An unkeyed list is not wrong — it updates each position in place, which is exactly right for a list
whose order never changes.

One position can switch between a keyed and an unkeyed list, in either direction, and render
correctly — the items are the same kind of thing, and an unkeyed one simply has no key to match on.

## Preserving DOM — `hold()`

```js
renderInto(html`<div>${hold(editing ? editor(state) : viewer(state))}</div>`, host);
```

`hold(result)` parks the DOM it replaces instead of destroying it, keyed by template identity, and
brings it back when that template returns. lit calls this `cache`. What survives is everything no
attribute records: what the user typed, a checkbox or radio the user set, a `<select>`'s chosen
option, a `<details>` left open, a media element's playback position — and the nodes themselves, so
the element that had focus is the same element when it comes back.

**A scroll offset does not survive, and cannot.** Every engine resets `scrollTop` to zero the moment
an element leaves the document — measured on Chromium, Firefox and WebKit, which report `0` while
parked, `0` on return, and `0` even for a node moved directly between two attached parents. Nothing an
applier does with the nodes can hold it, and lit's `cache()` cannot either. If a scroll position
matters, read it before the toggle and restore it after.

Anything that is not a template passes straight through — there is nothing to park for a string, a list, `null` or `false` — so `hold(editing && editor())` is safe to write, and the editor is rebuilt when it returns: parking happens only when another held template takes its place.

**A parked template's refs keep their element** — parking is not destruction, and the element comes back. They are released when the section itself goes away, along with everything it parked; clearing the section (`null`) keeps what it parked.

It only re-adopts a template it has seen at **that same call site** — two `hold()` calls in
different templates are two different templates, and neither adopts the other's DOM. The other
direction is also safe, and reads less obviously from "call site": every keyed **row** of a list
shares one call site, and each still holds its own state — the cache rides the row's own part, so
two rows toggling through the same `hold` never adopt each other's parked DOM, including through a
reorder while one is parked. Measured, and pinned in the combination matrix.

**It keeps every shape it has parked, for as long as the part lives.** That is the point — a tab
strip of twelve panels holds twelve, and each comes back exactly as it was left — but it is a cache
with no eviction, so `hold` over an unbounded set of templates retains an unbounded amount of DOM.
Verified: fifty distinct shapes cycled through one `hold` and the first still re-adopted its own
nodes. lit's `cache()` behaves the same way, and for the same reason — evicting would silently throw
away the state the applier exists to preserve, which is worse than holding it. Use `hold` for a
set you can name, and let an unbounded one rebuild.

## Write stable shapes

Rendering the same elements every pass and toggling `hidden` is faster than swapping one subtree for
another. Template identity holds, so values update in place rather than the subtree being torn down
and rebuilt. Both forms are correct; this one is cheaper.

```js
// fragile — two sibling parts, each swapping between a template and ''
html`<section>
  ${items.length === 0 ? html`<p>empty</p>` : html`<ul>${rows}</ul>`}
  ${busy ? html`<p>loading</p>` : ''}
</section>`;

// preferred — one shape, visibility toggled
html`<section>
  <p ?hidden=${items.length > 0}>empty</p>
  <ul ?hidden=${items.length === 0}>${rows}</ul>
  <p ?hidden=${!busy}>loading</p>
</section>`;
```

[`/profiler`](#verajsrendererprofiler) exists to make the difference visible: it counts templates
committed in place against templates that replaced a different template.

## Entries

| Import | What it adds | Ships in production |
| --- | --- | --- |
| `@verajs/renderer` | the renderer | yes |
| `@verajs/renderer/hydration` | `hydration` (wire it beside the renderer) — the first render adopts server-rendered DOM | yes |
| `@verajs/renderer/hydrate-slots` | `hydrateSlots` (wire it) — reads the server's light-slot format, for an app that hydrates light slots | yes |
| `@verajs/renderer/keyed` | `keyed(key, result)` — keyed list reconciliation | yes |
| `@verajs/renderer/spread` | `spread(props)` — binding names resolved at runtime | yes |
| `@verajs/renderer/tag` | `` tag`h1` `` — an element whose tag name is decided at runtime | yes |
| `@verajs/renderer/slots` | `slots` (wire it) + `slotted(host, name?)` — light-DOM `<slot>` distribution | yes |
| `@verajs/renderer/namespaces` | `namespaces` (wire it) — an `html` template parsed in the namespace of where it lands | yes |
| `@verajs/renderer/elements` | `elements` (wire it) — behavior attached to claimed elements in templates, mounted and unmounted with their instances | yes |
| `@verajs/renderer/portal` | `portal(target, template)` — a component draws into ANOTHER element (a modal on `document.body`), in a range of its own | yes |
| `@verajs/renderer/until` | `until(promise, fallback)` — a promise at a child position: the fallback, then its value | yes |
| `@verajs/renderer/allow-refresh` | `allowRefresh(rule)` — lets a page bind its own `<meta http-equiv="refresh">` | yes |
| `@verajs/renderer/native-elements` | `nativeElements` (wire it) — `init` on a built-in element (a `div`, a `section`…) with a custom element's lifecycle | yes |
| `@verajs/renderer/multi-window` | `multiWindow` (wire it) — components left in a pop-out or an iframe are released when that window closes | yes |
| `@verajs/renderer/profiler` | a superset that measures template churn | no — development only |

`/profiler` re-exports the whole public API, so it is a drop-in replacement for the base import. **Never mix it
with `@verajs/renderer` in one app** — that loads two renderers with two template caches, and profiling while
rendering through the other observes an instance nothing renders into (measured: renders reported zero frames while
the page updated correctly). `formatReport` says so when it observed nothing, because a zero report is otherwise
indistinguishable from an app with nothing to optimize. **A hydrating app profiles like any other:** wire
`hydration` beside the profiler's renderer — `wire([renderer, hydration])` with `renderer` from
`@verajs/renderer/profiler` — and its adoption is profiled too.

## `@verajs/renderer/elements` — behavior on elements in templates

Attach behavior to elements *in templates* — "every `[autofocus]`", "every `<slot>`", "every
`<dialog open>`" — without a directive system and without touching the elements' markup. A
**claimant** is an ordinary insert on `'element'`: it is asked about each element of a template once,
when the template is first used, and answers with a shared behavior object or `undefined`. Every
instance of that template then runs the behavior's `mount` once its render has finished, and
`unmount` at teardown with whatever `mount` returned.

The example is a real gap. Measured on Chromium, Firefox and WebKit, the first `autofocus` element
rendered after page load takes focus and **every later one is ignored** — so the second form an app
shows, an edit dialog or a step two, never gets the focus its markup asks for. Five lines fix it:

<!-- recipe -->
```js
import { wire, html } from '@verajs/core';
import { renderer, renderInto } from '@verajs/renderer';
import { elements } from '@verajs/renderer/elements';

/** One shared object for every claimed element of every instance. */
const autofocus = { mount: (element) => element.focus() };

wire([
  renderer,
  elements,
  { on: 'element', fn: (el) => (el.hasAttribute('autofocus') ? autofocus : undefined), priority: 50 },
]);

const step = (n) => html`<form><label>Step ${n} <input autofocus name=${'step' + n}></label></form>`;
const [first, second] = [document.createElement('div'), document.createElement('div')];
document.body.append(first, second);
renderInto(step(1), first);
document.activeElement.blur();
renderInto(step(2), second); // a second form, later: focused, where the platform alone would not
if (document.activeElement.name !== 'step2') throw new Error('the second form did not take focus');
```

What a claimant can rely on:

- **It is asked about the TEMPLATE's element, once.** The element is inert: its tag and its
  **static** attributes are real, bindings are not applied yet — `autofocus=${x}` cannot be claimed on
  `x`. Claim the attribute's presence and decide in `mount`. SVG and MathML elements are asked too.
- **`create(element, adopted)` runs as each instance is created** — before its first update writes
  anything, and before the instance is connected anywhere — so the element holds exactly the static
  children the template wrote, each binding position still the empty text it parsed as. It is the one
  moment those can be told apart; `@verajs/renderer/slots` records a host's static children there.
  Nothing is kept from it, and it is optional.
- **`mount(element, { root, adopted })` runs once the render that created the instance has
  finished** — in the same end-of-render pass as refs, in document order, so a claim that MOVES an
  element does so after refs above it saw it in place (measure in `mount`, not in a ref) — so the whole tree is in place and connected if its container is — a nested instance is
  inserted only when its outer one is, which is why it does not run straight after the instance's own
  update. `root` is the render's container. An instance discarded before its render ends never mounts.
- **`unmount(kept, element)` runs once, at teardown** — a template swapped out, a keyed row dropped, a
  list shrunk, a container cleared — and only when `mount` returned something. **`hold()` is not
  teardown**: a parked instance keeps its mount and is not mounted again when it returns.
- **Several claimants may claim one element**; each gets its own `create`/`mount`/`unmount`, in wire order.
- **No updates.** A behavior that must react to values is a binding or an applier (`_$apply$`), not a
  claim — which is what keeps claims off the hot path.
- **A throwing `create`, `mount` or `unmount` is reported, never raised** — the rule a `&ref` follows:
  to the app's `'error'` chain with the component, else as uncaught (`reportError`), and the render,
  the other claims and the teardown carry on. Every throw is reported. A claim whose `create` threw is
  dropped for that instance — it never mounts or unmounts — and its element stays as the template
  built it.
- **Wire it before anything renders**, like `slots`: a template asks its claimants when it is first
  used, and a claimant wired later never hears about templates already built — development says so
  at `wire`, for this module and every other that decides per template (`namespaces`, `slots`). An app that wires no
  claimant pays nothing; one that does pays one walk per new template, and one short walk per
  instance of a template something claimed.

## `@verajs/renderer/until` — a promise in a template

```js
import { until } from '@verajs/renderer/until';

define('x-user', () => {
  const user = fetchUser();   // made ONCE, in the setup
  return () => html`<p>${until(user, html`<em>loading…</em>`)}</p>`;
});
```

It shows the fallback, then what the promise resolves to.

- **The same promise again** (any re-render) keeps what is shown: no flash, no second subscription. Make the promise in
  the setup, as above; one written inline in the template is a new promise, a new request, every render.
- **A new promise** shows the fallback again, and the old one's late answer is dropped, so a slow first request never
  overwrites a newer one.
- **Removed before it settles,** the answer is dropped.
- **Not a promise:** shown at once.
- **A rejection** keeps the fallback, and the browser reports it, as any unhandled rejection: in the console with its
  stack, and as an `unhandledrejection` event, which error monitoring hears. To SHOW an error, pass the caught promise —
  a caught promise resolves to whatever the handler returns:

  ```js
  html`<p>${until(user.catch(() => html`<b>couldn't load</b>`), html`<em>loading…</em>`)}</p>`
  ```

  That also keeps the browser from reporting an error you handled. For a refreshing state too, use `resource()` from
  `@verajs/store/resource`, which carries `loading`, `value` and `error`.
- **On a server** it renders the fallback and waits for nothing, and a rejection there is consumed: the server never shows
  the result, and an unhandled rejection would end a Node process. Hydration draws the fallback again and the value
  replaces it.

`until` is built on the `_$child$` protocol below; core and the renderer carry nothing for it.

## `@verajs/renderer/multi-window` — components in the windows your page opens

A component moved into another window's document — a pop-out (`window.open`) or an iframe — is kept by core, state and
all, and comes back the same way. When that window CLOSES with components still inside, nothing tells them: they stay
subscribed to this window's stores, alive and running, for the life of the page. Wire `multiWindow` and they are
released then:

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { multiWindow } from '@verajs/renderer/multi-window';

wire([renderer, multiWindow]);

const popup = window.open('', 'panel');
popup.document.body.append(panel);              // pop out: kept
popup.addEventListener('pagehide', () => document.body.append(panel));   // optional: bring it home as it closes
```

- **What is released:** every component of this core still in the closed window's document, shadow roots included —
  one moved there, one built there while it was out, one appended there directly. Each runs its cleanups once, and no
  write wakes it again.
- **When:** at that window's final `pagehide`, on this window's NEXT task, so your own `pagehide` handler runs first; a
  panel it moves home is no longer in the closed document and survives.
- **Not released:** a back/forward-cached hide (`persisted`), which can come back.
- **Cost:** nothing on any normal path (core hears a move into another document on its cold cross-window path only), and
  nothing at all for an app that does not wire it. It imports nothing.

In the platform's words: a `window.open` window is an *auxiliary browsing context*, an iframe's a *child navigable*,
moving a node into another document is *adoption* (core's `'adopted'` insert point), and a closing window's document is
*unloaded*.

## `@verajs/renderer/native-elements` — `init` on a built-in element

A custom element tells core when it leaves the page and when it comes back — its `connectedCallback` and
`disconnectedCallback` — so a component that calls `init(this)` there is torn down when it is removed, set up again when
it returns, and kept when it is merely moved. A built-in element (a `div`, a `section`) given to `init` tells nobody: by
itself it is drawn and stays reactive, but it is never released when removed. Wire `nativeElements` and it gets exactly
the custom element's lifecycle. (Not to be confused with `@verajs/renderer/elements`, above, which attaches behavior to
elements *inside* templates.)

<!-- recipe -->
```js
import { wire, init, html, createStore } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { nativeElements } from '@verajs/renderer/native-elements';

wire([renderer, nativeElements]);

const state = createStore({ count: 0 });
const panel = document.createElement('section');
document.body.append(panel);
init(panel, () => () => html`<button @click=${() => state.count++}>${state.count}</button>`);

panel.remove();                // torn down: its effects' cleanups run, it leaves every store
document.body.append(panel);   // set up again, fresh — as a custom element re-added
```

- **Removed:** torn down, exactly as a custom element's removal (cleanups run, nothing it read keeps it alive).
- **Re-attached:** set up again — its setup runs again, so what the setup created starts fresh.
- **Moved** in one operation (`append`/`insertBefore` of a connected element), or **into another window's document** (a
  popped-out panel): kept, with its state.
- **Given `init` before it is on the page:** its setup waits for its first connect, as a custom element's does — a host
  built off the page and never attached is never set up and holds nothing.

**For a few hosts, not for volume:** a built-in host carries a little more than a custom element (its closed root and two
small nodes), so it costs a little more to create and to collect. Use it for the handful of roots, islands and panels
an app has; anything created in volume — rows, items, repeated widgets — belongs in a custom element.

**How it hears:** each host gets a CLOSED shadow root holding a default `<slot>` (its light content renders exactly as
before) and a tiny custom element whose own callbacks fire when its host is attached, moved or removed — the same in
Chromium, Firefox and WebKit. The root is closed, so `host.shadowRoot` stays `null` and selectors see the host's children
as before.

**Not supported** (said by name in development; the element still renders, and is never released when removed):

- elements that cannot hold a shadow root — `ul`, `li`, `table`, `button` and the rest; supported are `div`, `section`,
  `article`, `aside`, `header`, `footer`, `main`, `nav`, `p`, `span`, `blockquote`, `h1`–`h6` and `body`;
- an element that already has a shadow root — including one `init` attached from a `shadow` option, or from the app's
  `renderer({ shadow })` default (an app with a shadow default has no supported built-in hosts);
- the host's own later `attachShadow()` (or declarative shadow DOM) — it now has one; development says why.

One thing changes for a supported host: a DIRECT child carrying a `slot` attribute (`<span slot="title">`) renders
nowhere, since the host's root has only a default `<slot>` (the same in every engine; a deeper descendant with one is
unaffected) — development says so, naming the host. Document CSS is otherwise unaffected — child and structural selectors, `:empty`, `:has()`, inheritance
and layout match a host without it.

Also: a built-in element built in a document with no window (`document.implementation.createHTMLDocument`, a
`DOMParser` result) is not set up; and a component left inside a window when that window closes (an iframe removed, a
pop-out closed, with the component still in it) is the app's to remove.

## `@verajs/renderer/portal` — drawing into another element

A component's own render goes into its own root. To draw somewhere ELSE — a modal or a toast on `document.body`, a
tooltip in an overlay layer — call `portal(target, template)` in its setup:

<!-- recipe -->
```js
import { wire, define, html, createStore } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { portal } from '@verajs/renderer/portal';

wire([renderer]);

const state = createStore({ open: true, title: 'Saved' });
define('x-toast', () => {
  portal(document.body, () => (state.open ? html`<div role="status">${state.title}</div>` : ''));
  return () => html`<button @click=${() => (state.open = !state.open)}>toggle</button>`;
});

const toast = document.createElement('x-toast');
document.body.append(toast);   // the button in the component, the status line at the end of <body>
toast.remove();                // the status line goes with it
```

- **A range of its own.** It appends two comment markers to `target` and draws between them, so any number of portals
  share one target and none touches what was there before it.
- **The render's slot.** It is drawn when the component's render is (a keyed `.map` keeps its rows with their items, and
  layout effects see it drawn), it updates from what it reads like any render, and what a draw made and no longer
  reaches — a hidden automatic list, a computed — is released as a render's is.
- **Owned by the component.** Removing the component takes its content and its markers out of `target`; a component
  that `persist`s takes them out while it is away and draws them again when it is back — appended at the END of
  `target` again, so its order among the target's other children (two open modals) can change. Moving the component into
  another window's document (a pop-out) leaves the portal where it is — `target` is where it was asked to draw — and it
  stays live.
- **Light DOM.** It draws into `target` itself, never into a shadow root: into a shadow host, the content is the host's
  light content, placed by its `<slot>`. Styles are therefore `target`'s, not the component's — a shadow component's
  `static styles` do not reach a portal's content (style it in the document, or with its own `<style>`). Events bubble
  from the content up through `target`'s ancestors, not through the component.
- **The client only.** On a server a portal registers nothing: the server renders the component's own template, and
  hydration adopts that and then draws the portal once.
- **Call it in a setup.** It belongs to the component being set up; after an `await` in an async setup none is, and it
  throws, as `effect` does (`no-owner`).

It keeps `@verajs/core` external in every build (its draw is one of core's effects; inlined, it would be a second core),
so a CDN page's import map names `@verajs/core` beside it — as it already does for `@verajs/store`.

## `@verajs/renderer/namespaces` — a template parsed where it lands

A template's namespace is normally fixed by its tag: `` html`…` `` is HTML wherever it goes, which is
why a shape handed into an `<svg>` needs `` svg`…` ``. Wire this module and the renderer instead
parses an `html` template **in the namespace of the position it is committed into** — the way the
browser's own parser treats markup written inside an `<svg>`:

<!-- recipe -->
```js
import { html, wire } from '@verajs/core';
import { renderer, renderInto } from '@verajs/renderer';
import { namespaces } from '@verajs/renderer/namespaces';

wire([renderer, namespaces]);

const Frame = (children) => html`<svg viewBox="0 0 24 24">${children}</svg>`;
const host = document.createElement('div');
renderInto(Frame([html`<title>Close</title>`, html`<path d="M0 0h24"></path>`]), host);

if (host.querySelector('path').namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('not SVG');
if (host.querySelector('title').namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('not SVG');
```

The answer comes from the parser, not from a list: SVG's camelCase names keep their case,
`<foreignObject>`, `<desc>` and `<title>` hold HTML again, MathML's token elements likewise, and the
same strings committed into a `<div>` stay HTML. Under a MathML parent the parser's answer depends on
the child as well — `<svg>` inside `<annotation-xml>`, `<mglyph>` inside `<mi>` — so there it is asked
with the template's own first tag.

- **`@verajs/jsx` wires it for you**, from every file it compiles — JSX cannot write `` svg`…` ``.
- **Wire it before anything renders.** It applies to a template when the template is first built, so
  one built earlier keeps the namespace it was built in; development names that case.
- **`svg`/`mathml` tags still work** and still decide their own namespace — wiring this changes only
  `html` templates.
- **What it costs**: its own bundle, only when wired. The renderer's update path is untouched; a
  template is resolved once per instance it creates, measured at parity with explicit tags on
  Chromium, Firefox and WebKit.

## `@verajs/renderer/slots` — light-DOM slots

Native `<slot>` needs a shadow root. This entry teaches the renderer to distribute a light-DOM
component's own children into the `<slot name="…">` positions of its template, so **one component
works in both modes** — users write `<div slot="title">` exactly as they would against shadow DOM.

**Wire it at your app entry, before anything renders.** A template resolves this once, at
construction, and is interned per call site for the life of the page — so wiring `slots` after a
component has already rendered does not reach that component, and it keeps showing its fallback
content while the children the host was given sit beside it as stray markup. Development names it
when it happens, but the rule is cheaper than the diagnostic: wire it in the same call as the
renderer, `wire([renderer, slots])`.

`slots` is an array of the modules behind it, which `wire` accepts nested: `slotDiscovery` — which claims each
`<slot>` through `@verajs/renderer/elements` and captures a light host's children at `init`, before its first render —
and the distribution itself. `slotDiscovery` is exported too; an app wires `slots`, which includes it.

Given this markup:

```html
<my-card>
  <h2 slot="header">Hello</h2>
  Body text goes to the default slot.
</my-card>
```

<!-- recipe -->
```js
import { init, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { slots, slotted } from '@verajs/renderer/slots';

wire([renderer, slots]);

customElements.define(
  'my-card',
  class extends HTMLElement {
    connectedCallback() {
      init(this, () => () => html`<article>
          <header><slot name="header" @slotchange=${(e) => this.onHeader(e.target)}>Untitled</slot></header>
          <main><slot>Nothing here yet.</slot></main>
        </article>`);   // LIGHT DOM — no shadow option
    }
    /** Written exactly as it would be against a shadow root, and it runs in both. */
    onHeader(slot) {
      console.log('header is now:', slot.assignedElements().map((el) => el.textContent));
    }
  }
);

const card = document.createElement('my-card');
card.innerHTML = '<h2 slot="header">Hello</h2>Body text goes to the default slot.';
document.body.append(card);

await new Promise((resolve) => requestAnimationFrame(resolve));
console.log(card.querySelector('header').textContent); // "Hello"
console.log(card.querySelector('main').textContent); //   "Body text goes to the default slot."
console.log(slotted(card, 'header').length); //           1
```

`slots` is the insert descriptor you wire; that is all a consumer touches.

> **Wire the renderer as a MODULE — `wire([renderer, slots])` — not as a bare function.** Both
> spellings register a renderer, and only the module form runs the descriptor's `connect()`, which
> is how the renderer receives the app's insert registry and therefore how it finds this seam at
> all. `wire({ on: 'render', fn: renderInto, priority: 50 })` leaves that registry unset, so every
> `<slot>` renders its fallback and nothing says why. (That spelling is documented for wiring a
> DIFFERENT renderer — lit-html — where there is no seam to find.) The assignment follows
the platform's own rules — elements to the slot their `slot` attribute names, text to the default
slot, fallback shown only while a slot is unassigned and restored when it empties, direct children
only. **Every node goes to the slot its own `slot` names** — including the nodes a binding in the
page's template writes, so ``${items.map((i) => html`<li slot=${i.where}>…</li>`)}`` distributes
exactly as the same markup written out by hand, and keeps doing so as the list changes. Live:
appending, removing, or re-slotting children redistributes automatically. Re-renders leave slotted
nodes in place, identity intact, so focus and input values survive.

**Server-rendered and hydrated.** `@verajs/ssr` emits already-distributed markup — each filled slot's
content between two comments, exactly as this module leaves it on the client — and states the light
tree on each host. A hydrating page adopts it in place, nested components included, with one more
module wired, which only an app that hydrates light slots loads:

```js
import { hydrateSlots } from '@verajs/renderer/hydrate-slots';
wire([renderer, hydration, slots, hydrateSlots]);
```

Without it, a server-rendered host with light content is left exactly as served — never cleared — and the console
names what to wire (`hydration-slots`); a host the server stated empty (`1:`) hydrates without it.
**Wire `slots` on the server too:** a server without it writes no light-tree statement, so every
component it rendered is taken for client-made and renders fresh on the client — its server markup kept, hidden, as
unassigned light content — and no warning is possible, because the client cannot tell the two apart. **Serve the server's HTML unmodified, comments included:** a
minifier that strips comments removes the slots' markers, and the host renders fresh, as React, Lit
and Solid treat a missing marker. The light-tree statement carries a format number, so render and
hydrate with matching releases of `@verajs/ssr` and `@verajs/renderer`: a page in another format
renders fresh, its content kept, and the warning says so. A component host carrying no statement was
made on the client, and gets a client first render rather than an adoption.

**Measured, including where it still differs.** `tests/browser/slots-conformance.test.js` runs whole
component lifecycles through a real shadow root and through this module on Chromium, Firefox and
WebKit, comparing the composed tree and element identity after every step, and every scenario
matches — slot forwarding (a `<slot>` placed inside another light component shows what the outer slot
shows) and `hold()` inside content one template places into another component included.

**A `<slot>` inside another slot's fallback works**, and takes over at the moment that fallback
becomes visible — the same thing the platform does, verified by layout on three engines. Slots are
handed over in document order, so a slot's nested slots are taken over first, while they still have
a parent to anchor into.

**`::slotted()` is shadow-only and deliberately not translated.** In light DOM the slotted content
is in the same tree, so an ordinary descendant selector reaches it — and reaches deeper than
`::slotted()` can, which only ever matched top-level assigned nodes. Measured on three engines, the
two are exactly complementary: neither spelling reaches across. A component that renders both ways
writes both, `::slotted(img), [part="body"] img`, exactly as `:host, :scope` was needed before
`:host` became translatable.

The asymmetry with `:host` is the reason one is translated and this is not. `:host` styles the
component ITSELF and nothing else can supply it, so a component from npm that uses it is visibly
broken in light mode. `::slotted()` styles the USER'S content, which in light DOM the page author
can already reach — so the failure is a missing default rather than a broken component, and making
it work would mean writing framework attributes into the user's own markup.

### Late children

**A node added AFTER the first render joins its slot with full native semantics** — bare text and
attribute-less elements included, in document order, exactly as a shadow root would assign them.
A light host's own render occupies one range of its children, bracketed by the renderer's own
comments, so a node added outside that range is knowably the user's: added before it, it joins
ahead of everything the host was given; after it, behind. `slot=""`/`slot="name"` still route, they
are simply not required. Inside a slot, use `before()`/`after()` on what is already there (see
below) and the new node joins at that place in light order.

Two things are worth knowing: whitespace appended to a light host suppresses the default fallback,
which is parity (a shadow root does the same), and re-slotting a node (`slot="a"` → `"b"`) rejoins
in light-tree order rather than arrival order. Every position you can reach orders exactly as the
platform does — what light has fewer of is positions you can name, since a distributed child is no
longer a direct child of the host.

**Cloning a RENDERED light component does not work, and cannot.** `cloneNode(true)` copies a
light host's children — which after a render are the component's own output with the user's slotted
nodes already distributed into it. The clone then captures all of that as its slot content, so its
rendered tree ends up nested inside its own default slot. A shadow component clones cleanly for the
opposite reason: `cloneNode` does not copy a shadow root, so the clone re-renders and its light
children are still just its light children.

Nothing can detect this — after a render the user's content and the component's output are the
same kind of node in the same tree, and the original user content was consumed at the first render,
so there is nothing to recover. **To duplicate a component, clone the SOURCE markup and let the copy
render itself**, rather than cloning a live instance. This matters most to anything that duplicates components as an operation: an editor
canvas, a repeater, a drag-to-copy.

**`slotted(host, name?)`** is the component-internal accessor — what the user assigned to a slot,
answered identically in shadow mode (native assignment) and light mode (the capture map). Omit
`name` for the default slot. Component authors reach for this; app users do not.

**When the assignment is current.** Whatever a template does is distributed by the end of that render — an outer
template changing a component's children included — so code measuring slotted content right after a render (a layout
effect, `getBoundingClientRect`) sees the new assignment. A light host changed directly by your code
(`host.append(node)`, `node.slot = 'x'`) is redistributed by the next microtask, or at once when its slotted content is
read through the slots API (`slotted()`, `slot.assignedNodes()`).

### Where the `<slot>` element is

**A slot with content steps out of the page, and its content stands in its place. A slot with
nothing assigned stays in the page, showing its fallback.** So the rendered tree reads the way the
composed tree of a shadow root reads: where a slot has content, that content is a child of the
slot's parent; where it has none, the fallback is the `<slot>` element's own children, and the
HTML standard's UA stylesheet gives every `<slot>` `display: contents`, so the element itself adds no
box. The switch happens each time a slot gains its first node or loses its last one.

Two things follow. `querySelector('slot')` finds exactly the slots currently showing their
fallback, and none that have content — so reach a slot through `&ref` or `event.target`, never by
selector. And a structural selector written against your template (`:first-child`, `> h2`) sees the
slotted content where a filled slot stood, which is where a reader sees it.

### The `<slot>` element is still the component's handle on the slot

A slot is not only a position, and a component that keeps up with what it was given binds to the
element itself. All of that means here what it means in a shadow root:

```js
return () => html`<header>
  <slot name=${section} &ref=${(el) => (this.slot = el)}
        @slotchange=${(e) => wire(e.target.assignedElements())}>Nothing yet</slot>
</header>`;
```

- **`@slotchange`** fires on first assignment and on every change after it — and only then, so a
  child added without a `slot` attribute fires nothing. The sequence and each event's
  `assignedNodes()` are asserted against real shadow DOM, which is the oracle for this. It fires
  for a slot whose rendering is currently displaced too (assignment is independent of rendering),
  exactly as native does for a slot that is not on screen.
- **`node.assignedSlot` answers light slots too.** The platform's getter knows only shadow roots, so slots replaces it
  once per window, at that window's first light host. It answers for the nodes slots placed, from what distribution
  already records (nothing is written per node), and defers to the getter it replaced for every other node, so
  shadow-DOM nodes, other copies of Vera, and other code that patched it answer as before. One case stays native: a node
  created in another window (an iframe's parent) and placed into a light host here reads `null` unless its own window
  also has a light host. The forward reads carry the same fact: `slot.assignedNodes()` through a `&ref`, or
  `slotted(host, name)` from outside.
- **Only a component that needs slotting pays for it.** One with no light content and no `<slot>` gets no observer and
  no hidden element; a component is observed from its first `<slot>`. So a child appended by hand to a component that
  has neither shows until a slot renders — native hides it. `observeSlots: 'eager'` observes a component
  from its first render instead — `init({ host: this, observeSlots: 'eager' }, setup)` — as a shadow root follows
  every host; `wire([renderer, slots({ observeSlots: 'eager' })])` makes that every light component's default (its own
  `observeSlots` wins), at an observer per component. The default, `'lazy'` (paired as HTML's `loading` pairs them),
  starts at the first `<slot>` or light child and is fully correct for everything a template renders. A value it does
  not have reads as `'lazy'` — the built-in default, even where the app's is `'eager'`, as `foreignNodes` does — and
  development says so.
- **A component that renders no `<slot>` and reads its own children opts out**, on its class:
  `static ownsChildren = true`, or `define({ tag, ownsChildren: true }, setup)` (tabs wiring its own buttons and panels, a
  trigger the author wrote and the component wires in place). On a page that wires slots for other components, its children then stay where they were written (and `@verajs/ssr` serves them so); without
  it they wait in the hidden element, since no slot of its takes them. A static rather than an `init` option, so the
  component says it whether or not the page wires slots. One that declares it and renders a `<slot>` anyway gets that
  slot's fallback only, and development says so once.
- **A component you remove by hand and put back follows the hand-edit rule.** What its outer template then writes into
  it is distributed by the component's own observer, a microtask later, not by the end of that template's render; the
  slots API reads it at once (it flushes), and a direct DOM read in the same task can still see the old content.
- **A `<slot>` removed by hand unassigns its content, as in a shadow root.** Its content shows in the next slot of that
  name, or nowhere: through the slot's own `remove()` / `replaceWith()`, or by removing its parent or an ancestor (a
  microtask later, the hand-edit rule). One spelling cannot work: a slot WITH content has stepped out of the page (its
  region stands in its place), so `slot.parentNode` is `null` and `parentNode.removeChild(slot)` has nothing to call.
- **Insert `<slot>`s through the template, or observe the component eagerly.** On a component observed lazily (the
  default), a `<slot>` inserted by hand is not one the template rendered, so it stays empty, where a shadow root uses it
  at once. With `observeSlots: 'eager'` it is claimed like the template's own. Rendering the slot conditionally
  (`${open ? html`<slot></slot>` : null}`) works in every mode.
- **Bind `slotchange` directly — do not count on it reaching the host.** In a shadow root one listener
  on the root hears every slot by bubbling. Here a slot with content is out of the document, so the
  event fired as it fills has no tree to climb, while the one fired as it empties — the slot is back
  in the page by then — does climb: a host-level listener hears some changes and not others. Use
  `@slotchange` on each slot, which hears all of them and hands you the right `event.target`.
- **`assignedNodes(options)` / `assignedElements(options)`** answer from the live assignment,
  through `event.target` or a `&ref`. With nothing assigned, `{ flatten: true }` gives the fallback
  actually on screen — slottables only, so a comment you wrote into fallback content is not in it,
  and a nested slot flattens through to whatever it is showing, both as the platform does.
- **Use `child.before(node)` / `child.after(node)`, never `host.insertBefore(node, child)`.** A light
  host's children are physically moved into the slot they are assigned to, so a child you appended
  and kept a reference to is no longer a *direct* child of the host — and `insertBefore` throws
  `NotFoundError` when its reference node is not a child of the node it is called on. In a shadow
  root the same line works, because there nothing moves. `before()`/`after()` route through the
  node's own current parent, so they are correct in both modes, and the content lands in the order
  you asked for. This is the sharpest difference between the two modes and the easiest to hit.
- **A slotted component is MOVED into its slot, and a Vera component is not torn down by it.** Each
  slotted node goes from where it is to where it is shown in ONE DOM operation, which core treats as a
  move: a component that called `init()` keeps its effects, state and setup through it — nothing runs
  twice, as nothing runs twice under native slotting, where nothing moves at all. A custom element
  that is not a Vera component gets the platform's callbacks for a move: `disconnectedCallback` and
  then `connectedCallback`.
- **A node no slot takes stays connected, and is not rendered — as under native slots.** A light
  host has no second tree to hide it in, so it waits in a hidden container the host is given for
  the purpose, `<ins hidden data-vm-unassigned>`, its FIRST child: a component in it keeps running (its
  effects stay live), it is still in the host's tree for `querySelector`, as a native unassigned
  light child is, and when a
  slot for it appears it moves there in one operation and is kept. The container is there only
  while it holds something, so a host whose content is all assigned has no extra child. When it is
  there, it is a child of your host like any other: `host.children`, `:scope > *`, `:first-child`,
  `:nth-child()` and `:empty` see it — write `:scope > :not([data-vm-unassigned])` where that matters.
  It stays hidden whatever a stylesheet says (an inline `display: none !important` beside `hidden`).
  It is a standard element, so it is valid HTML around any content, and `:defined`: a lazy loader
  or a "wait until every element is defined" check never waits on it.
- **`name` can be a binding.** `<slot name=${section}>` routes by the name it actually has, and
  re-routes if it changes between renders.

**A `<slot>` carries presentation only while it shows its fallback** — `class`, `style`, `id` and
other plain attributes. Once it has content it steps out of the page and its attributes go with it,
while in a shadow root they keep applying. Put them on a real element around the slot. Development
builds say so, naming the attribute, rather than leaving it to be found.

Additive like `keyed`/`spread`: it imports no renderer and reaches the one present through the wired
seam, so it is safe beside any renderer entry on a CDN page. The entry is
**<!--size:slots.gzip-->6.24 KB<!--/size:slots.gzip-->** gzipped and only apps importing it pay;
`@verajs/renderer` itself carries only generic hooks it plugs into. It is also Node-safe to import —
it imports nothing and touches no DOM until something renders — so a universal app can wire it on
both sides.

## `@verajs/renderer/hydration`

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hydration } from '@verajs/renderer/hydration';

wire([renderer, hydration]);
```

One more module wired beside the renderer — nothing else changes. The first render into a container that already has
children **adopts** them as server output of the same template: node identity is preserved, listeners attach, and
updates mutate the adopted nodes. Hydration here is **markerless** — server HTML carries no framework comments (light
slots aside: each filled slot's content sits between two, see [`/slots`](#verajsrendererslots--light-dom-slots)), and
the client repairs its own anchors into the adopted DOM.

**Server-rendered HTML must be hydrated.** A client that does not wire `hydration` renders beside the server's markup
— two copies, the server's dead — because a first render appends, and markup without a marker cannot be recognized.
The one case that can be: with slots wired, the server states every component host it renders, so on a client
without `hydration` a host stated empty (no light content) is cleared and rendered once, and a host holding the page's
light content stands exactly as served with a coded error (`hydration-unwired`; development names what to wire); development warns
once per page. A host that arrives with no children at all is simply rendered fresh, whatever its statement says, since
there is nothing to duplicate or lose. Its `data-vm-light` attribute is then left in place. That is harmless: only a
host's first render ever reads it, and a server re-states it on every render, so a copy of the live page (an editor's
save, a devtools copy of `outerHTML`) carrying it is no different from served markup.

Any disagreement with the server markup clears the container (keeping `<style data-vm-sheet="styles">` tags)
and renders fresh, so correctness never depends on the server output being right. A DOM node at a
child position is the one thing the server cannot have rendered; it is inserted without giving up
adoption of everything around it.

**A fallback warns in every build, naming the first place the two renders disagreed** — development
spells it out, *"expected `<p>` and found `<div>`"*, *"`<ul>` contains `<li>`, which the template does
not describe"*; production prints the kind and the node it found. It is said once per kind of
disagreement per hydration pass, so a list whose every row disagrees the same way is one line. The page
is correct either way, which is the point of the fallback and also why it needs saying: that
container's markup was just thrown away, and with nothing observable to notice, the only symptom is
a first paint that is slower than the one you paid a server render for. An attribute is **read** during
adoption and written only if it disagrees — a right one costs no write, a wrong one is repaired — and
neither is a fallback.

**Form state stands.** A form control's `.value`, `.checked` and `.selected`, a `!name` on a built-in
element and a `<select>`'s selection are recorded, not written, so whatever the user typed before the
script arrived is kept (a `!name` then compares on the next render and takes over, as it always does).
**Whoever writes an element's content owns its verification.** A custom element's children are its own
render: when the template writes nothing inside the tag, adoption leaves them to the component (what the
template does write inside it is compared as usual). And an element whose whole content is one `${…}`
adopts as that value's range, with no marker put in.

**A fallback costs one container, not the page.** Adoption is decided per container, so components
hydrating into their own roots are independent: one that disagrees rebuilds and warns, and every
other one keeps the server's nodes. Measured in `tests/hydrate-mismatch.test.mjs` — three containers,
one mismatch, one warning, two adoptions. Worth stating because the warning used to imply otherwise
and sent the reader hunting for a page-wide cause.

**Comments are outside the comparison, in both directions** — a comment in your template is not
required in the server markup, and one in the server markup that your template does not have is not
a disagreement. A comment renders nothing, so neither direction changes what a reader sees; matching
on them would only cost every commented template its adoption.

On a CDN page, load `vera-renderer-hydration.min.js` beside `vera-renderer.min.js`, from the same version, and wire both. Apps that never
hydrate download none of this.

### Importing this in Node

**`@verajs/renderer` needs a DOM to be imported at all**, not merely to render. It captures
`document` at module scope (and creates its scratch fragment there) — so `import '@verajs/renderer'` on a server throws
`ReferenceError: document is not defined` before any of your code runs. The same is true of
`/profiler`, and of `@verajs/jsx/standalone`, which contains a renderer.

This is worth stating because [`@verajs/router`](../router#node-and-ssr) documents the opposite
about itself, and the asymmetry is easy to read the wrong way. The rest of the family is Node-safe:
`@verajs/core`, `@verajs/inserts`, `@verajs/store` and `/collections`, `@verajs/router`,
`@verajs/styles`, `@verajs/autoloader`, `@verajs/jsx` (the transform), `@verajs/ssr` — **and
`@verajs/renderer/keyed`, `/spread`, `/tag`, `/hydration` and `/hydrate-slots`**, which hold no DOM of their own even
though their parent entry does.

In a universal app, hand the renderer in rather than importing it in shared code — which is what
`examples/kitchen-sink/wiring.js` does, taking it as a parameter so the server can pass `null`.
`tests/node-import-safety.test.mjs` holds both halves of that list.

## `@verajs/renderer/spread`

Spread a props object onto an element, with names resolved at runtime.

<!-- recipe -->
```js
import { init, createStore, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { spread } from '@verajs/renderer/spread';

wire([renderer]);

customElements.define(
  'x-field',
  class extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ disabled: false });
        const props = {
          id: 'email',                                  // attribute
          placeholder: 'you@example.com',               //   "
          '.value': '',                                 // property
          '?disabled': state.disabled,                  // boolean attribute
          onInput: (e) => console.log(e.target.value),  // event — @input works too
        };
        return () => html`<input ${spread(props)} />`;
      });
    }
  }
);

document.body.append(document.createElement('x-field'));
```

Keys carry the same sigils as written bindings, so a spread key and a written binding mean the same
thing — `.value`, `?disabled`, `@click`, `onClick`, and `&ref` for an element ref.

**A key that cannot be written into markup is skipped**, with a warning in development. That is any
name holding whitespace, a quote, `<`, `>`, `/`, `=`, a backtick or a control character. Engines are
more permissive than markup — measured across Chromium, Firefox and WebKit, `setAttribute` accepts
`"`, `'` and `<` — but a name that binds in the browser and cannot survive server rendering is worse
than one that works nowhere, so both sides apply the same rule. Skipped rather than thrown: the keys
are runtime data, and one bad name in a props bag should not cost the render.

Several spreads on one element are supported — each element position owns its own keys, so
`<div ${spread(a)} ${spread(b)}>` works and neither releases the other's bindings.

Keys are strings carrying sigils, so TypeScript cannot check them against the element's attributes.
That is a genuine step down from written bindings, and the trade for names that are not known until
runtime.

### `props()` — a typed bag of property bindings

For the common case where every key is a **property**, `props()` removes both the sigils and the
typing gap:

```js
import { props } from '@verajs/renderer/spread';

html`<calendar-day ${props({ date, events })}></calendar-day>`
```

```jsx
<calendar-day {...props({ date, events })}></calendar-day>
<calendar-day date={date} events={events} />   // JSX only: bare props ARE props on a component tag
```

One function, both surfaces — JSX compiles `{...x}` to `spread(x)`, and `spread()` recognizes an
already-branded result, so the two spellings are literally the same call. In JSX the bag is
optional altogether: on a dash-named tag a bare prop compiles to the `.name` binding directly
(`@verajs/jsx`'s README has the two attribute carve-outs), so `props()` is the template's
spelling and the bag for names not known until runtime. It exists because an
attribute is always a string: an array, a `Date` or a store can only reach a custom element as a
property — and while vera's JSX accepts the sigil spelling `.date={d}`, TSX's type-checker refuses
it (TS1003), so the bag is the typed path.

Three rules, each earned:

- **Keys are property names, never sigils** — `props({ date })` binds `.date`. Events and boolean
  attributes keep their own spellings (`@click`/`onClick`, `?disabled`); this bag is properties
  only, by definition.
- **Prefer keys spelled conditionally over bags that change shape**:
  `props({ date: loaded ? date : null })` — key present from the first render — over
  `props(loaded ? { date } : {})`. Both work (a key that appears later on a component is adopted
  live, and one that disappears restores what the element held), but a stable shape means values
  update in place, the same reason templates prefer `?hidden` over swapped subtrees.
- **A type argument makes the bag checked**: `props<CalendarDay>({ dat })` is a compile error
  naming the misspelling — the checking that sigil-keyed spread genuinely cannot have.

### How a component receives them

Nothing to declare on the other side — no `static properties`, no props argument. A component that
calls `init()` finds every bound property on `this`, **reactively**: reading `this.date` in a
render tracks it, the parent's next commit re-renders, and a store or `signal()` passed through stays
live because it arrives by identity. The full reception contract — including what happens when the
component's module loads *after* the parent rendered — is documented with `init()` in
`@verajs/core`'s README; this package's half is the delivery:

- **A property is not an attribute.** `date="…"` is an attribute — always a string, visible in
  markup. `.date=${…}`/`props({ date })` is a property — any value, by identity, invisible to
  `getAttribute`. Components receive **properties**; attributes are for CSS hooks and static
  markup.
- **Delivery survives lazy definition.** A property bound before the element's module runs would
  otherwise be destroyed by the class's field initializers at upgrade (at ES2022,
  `item?: T` emits a real `item;` that runs during upgrade). The renderer records what nothing
  received yet, and `init()` re-applies it — so a bound value outranks a class default, in both
  field spellings. Elements that never call `init()` keep the development warning and the
  `declare` advice instead.
- **Platform and foreign elements are untouched.** A property with an accessor anywhere —
  `.title`, a Lit-style element, anything that already receives it — is delivered plainly and
  never recorded.
- **SSR delivers, never serializes.** Under `@verajs/ssr`, a property bound on a rendered
  component tag reaches that child's server render by identity — the markup never carries it, and
  an unregistered tag passes through for the client to handle.

### Removing a key

A key that disappears between renders **restores what the element held before the binding existed**.

```js
renderInto(html`<input type="text" ${spread({ type: 'number' })} />`, host);  // type="number"
renderInto(html`<input type="text" ${spread({})} />`, host);                  // type="text" again
```

Not removed — *restored*. The usual framing, "what value means absent", has no answer for a
property: `delete` cannot remove a prototype accessor, and assigning `undefined` puts the literal
string `"undefined"` into a form field. Asked as "undo what this binding did" it is well defined for
every kind, because it reads the element's own pristine state — `""` for `input.value`, `undefined`
for a custom element's property.

**On a hydrated page it restores the server's value**, because that is genuinely what was there
before the binding: the server rendered this same spread, and a spread key *replaces* a static
attribute in server markup exactly as it overwrites one on the client. The original is gone by
construction, so bind `null` when you mean removal:

```js
renderInto(html`<input ${spread({ id: null })} />`, host);   // removes, on either path
```

One residue worth knowing: `.value`, `.checked` and `.selected` are mirrored to attributes
server-side so hydration can read them back, and releasing the property does not clear that
attribute. The property is correct either way; the attribute lingers as the field's *default* value.

A released event binding stops dispatching; the listener itself stays registered, which is how
written `@event` bindings behave too.

### What it costs, and why it is a separate entry

`@verajs/renderer` grows **25 B** gzipped for the protocol this uses, whether or not you import it —
measured 2026-09-28 by deleting the `_$apply$` branch and its teardown guard (a released ref must not
write `.value = null` onto an object that applies itself) and rebuilding, as a **difference** rather
than a pair of totals — the totals move with every change to this package and the difference does not.
Nothing regenerates it, so it is dated; re-measure the same way if it matters.
The entry itself is **<!--size:spread.gzip-->1.78 KB<!--/size:spread.gzip-->** gzipped, and only apps
that import it pay for that.

Runtime is at parity with writing the bindings out: both do one comparison per binding per render,
and the spread does one part-dispatch where five written bindings do five.

Template renderers bake attribute names into the template at parse time. That is what makes them
small and fast, and it is why neither this renderer nor lit-html has spread built in —
[lit's spread PR](https://github.com/lit/lit/pull/1960) has been an open draft since 2021.

The renderer itself holds only a protocol: a value at element position carrying `_$apply$` applies
itself. Everything else lives in this entry, which imports nothing — not even from the renderer — so
it loads alongside any renderer that honors the protocol, including your own.

## `@verajs/renderer/profiler`

<!-- recipe -->
```js
import { renderInto, profile, formatReport } from '@verajs/renderer/profiler';

/** `profile` awaits an async driver — driving an app means awaiting frames, and the render
    scheduler is `requestAnimationFrame`, so nothing commits inside one synchronous turn. */
const { report } = await profile(async () => { /* click around, await frames */ });
console.log(formatReport(report));
// 39 updated in place, 2 created, 19 rebuilt (32% of commits)
// Template identity churn — these were torn down, not updated:
//   10x  at body > main#app > ul.todo-list
//       <li class="done"><s>${…}</s></li>
//    -> <li><label><input type="checkbox">${…}</label></li>
```

`showProfiler()` puts the same numbers in a live panel in the corner of the page and returns a
function that removes it. The panel is plain DOM in a shadow root — it never renders itself through
the renderer, so it does not appear in its own measurements.

**Calling it again replaces the panel rather than adding one**, and a second call's `options` take
effect. That matters because the natural way to use this is a console — `showProfiler()`, look,
`showProfiler()` again — where the first return value is already gone: two panels would sit on top of
each other in the same corner, and the second one's teardown would stop profiling for the first,
which kept repainting a frozen report.

Full API: `startProfiling()`, `stopProfiling()`, `getReport()`, `isProfiling()`, `profile(fn)`,
`formatReport(report)`, `showProfiler(options?)`. The first four are `profile()` unrolled, for a
session that does not fit one callback — a long-running tab, a REPL:

```js
import { startProfiling, stopProfiling, getReport, isProfiling, formatReport } from '@verajs/renderer/profiler';

startProfiling();
// … interact with the app for as long as you like …
if (isProfiling()) console.log(formatReport(getReport()));   // read mid-flight without stopping
stopProfiling();                                             // freezes the report
```

This costs production nothing, and there is nothing to strip: the instrumentation sits behind a
`__DEV__` constant the build folds to `false`, so `vera-renderer.min.js` is byte-identical whether
or not this entry exists.

## Trusted HTML, and why there is no `unsafeHTML`

Every interpolated value is escaped at the render boundary. There is no `unsafeHTML` and there will
not be one: shipping a sanctioned opt-out puts an XSS sink in the public API, where it reads as
blessed in tutorials and in review.

Trusted markup goes through a property binding, so you write the sink yourself:

```js
renderInto(html`<div .innerHTML=${trustedMarkup}></div>`, host);
```

Greppable, obviously yours, reviewable as the security decision it is. Sanitize first
(`DOMPurify.sanitize`) unless the markup is genuinely your own, and put it on an element whose
children nothing else binds — the renderer owns the content of elements it renders into. `@verajs/ssr`
serializes it into the served page and hydration adopts it, behaving as the assignment does: a `<script>` in it
never runs and a `<template shadowrootmode>` never attaches, on either side.

**Only a tagged template is a template.** A value renders as markup only when its strings came from a tagged
template literal — an array owning `raw`, which nothing from `JSON.parse` can be. Data shaped like a template (an
API field an attacker turned into `{"strings": [...]}`, a real template sent through JSON, or a hand-built
`html([markup])`) renders as the text any object does, `[object Object]`, here and in `@verajs/ssr` alike — and here,
in development, with a warning each time a new one arrives. Never a throw: the value is attacker-controlled, and a throw would hand over the subtree. The
check runs where a template is first built, so a cached template pays nothing. (An ordinary object interpolated
as a child renders as `String(object)`, as before; one that cannot convert — a parsed `"toString"` key — throws,
as it does in React. Render a field, not a raw API object.)

**Development tells you; production pays nothing.** Misuse the renderer can see in a template's own source, or in an
obviously wrong call, is caught in development: a template that cannot work as written throws there (a name
expression, below; a value in TAG position, `<${x}>`, which needs a tag value from `@verajs/renderer/tag`;
`renderInto` without a container; `keyed` without a template; a template ending inside a tag; a binding beside or
inside an element in an SVG/MathML `<title>` or `<style>`, which this renderer reads as text), and a mistake that still renders
but not as meant is a `[vera]` warning (a self-closed `<div />`, a boolean child, a value that cannot
listen, `@clik`, a binding on an element the parser drops, content in the wrong namespace, a repeated key) — said
once where the mistake is in the template's source, and each time it happens where it is in a value (a boolean
child, a value that cannot listen, a repeated key). None of
it exists in the production build — those bundles are byte-for-byte what they would be without it.

**An attribute name cannot be an expression.** `<p data-${key}="1">` (or `<b ${name}="x">`, or
`<p ${key}-x>`) throws in development when the template is first used — `@verajs/ssr` refuses it in every
build — because the parser reads a name before any value exists. (Production pays nothing for the check:
a template is fixed source, so its first development render finds it.) A stray quote is the usual slip: in `<p a"${v}>`
the parser reads the quote as part of the name, so it is refused too. A name known only at runtime is a spread —
`${spread({ [`data-${key}`]: '1' })}` — which refuses what a runtime name must not become (an inline handler,
`srcdoc`, a `javascript:` URL); in development the error shows that rewrite for your template.

**Security: a bound URL cannot be a `javascript:` URL, and a bound `srcdoc` is refused.** A value
bound where a browser *navigates* — `href`, `src`, `action`, `formaction`, `xlink:href` or `data`,
as the attribute or as its property — is refused when it parses as a `javascript:` URL, and the
attribute is removed. The same holds for an SVG animation's `to`, `from`, `by` and `values` (every item
of a `values` list), on any element and whatever `attributeName` says: `<animate>`/`<set>` write their
value onto the attribute they animate, `href` included, and Chromium, Firefox and WebKit all run a
`javascript:` URL set on a link that way when it is clicked. It is read the way the URL Standard reads
a scheme, so `" jAvA\tscript:"` is caught as surely as `javascript:`, and it is judged on the whole JOINED value, so `href="java${x}"` is
caught too; the statics you write are yours and are never refused on their own. A value that is not a
string is converted ONCE and the string checked is the string written, so an object whose `toString`
changes its answer cannot pass as one URL and land as another. A custom element's property of the same
name (`<my-chart .data=${rows}>`) is its own business: an object arrives untouched, and only a string is
checked. A bound `srcdoc`
*attribute* is refused outright, because it renders its value as an HTML document —
`.srcdoc=${trusted}` is the deliberate spelling, exactly as `.innerHTML` is. A bound URL on a `<script>` (`src` or
`.src`; an SVG script's `href` or `xlink:href`) is refused outright (`script-source`), whatever it holds: it chooses the
code the script runs, and a page `@verajs/ssr` served runs it on load. Write the URL into the template, where it is
yours, or load the module with `import()`. A bound `href` on a `<base>` is refused the same way (`base-href`): every
relative and path-absolute URL after it resolves against it, a module script's `src="/assets/app.js"` included, so it
chooses where the page's code comes from. Write the base into the template, or give the router its prefix with its `base`
option (`router({ base: '/app' })`). A bound `http-equiv`, and a bound `content` on a `<meta>` that has an `http-equiv`
(written before or after it), are refused too (`meta-instruction`): the meta is then an instruction to the browser, and a
refresh's `content` navigates with no click. `<meta name="description" content=${…}>` binds. The element is read once, when
its binding is set up: a script that adds an `http-equiv` to it later has made the instruction itself, and the binding
writes on. There is no opt-out for URLs. `@verajs/ssr` refuses the same URLs, so a server never serves a link the client
refuses. Development builds name each refusal.

A page that binds its own refresh allows it by name:

```js
import { allowRefresh } from '@verajs/renderer/allow-refresh';
wire([renderer({ allowRefresh: allowRefresh((url) => url.origin === location.origin) })]);
```

The function is given the URL the browser would go to and the element, once for each new content, and only an answer of
`true` writes it. `allowRefresh(true)` allows any target. A `javascript:` or `data:` target, another `http-equiv`, a bound
`http-equiv` and a spread stay refused under both. A server has no page address to resolve against, so `@verajs/ssr` serves
a bound refresh under `allowRefresh(true)` and refuses it under a function. As on any attribute, a template writes `false`
and `true` as words, and `null` or `undefined` takes the attribute away; `data-vd-bind-content` takes it away for `false` too,
and writes it empty for `true`.

**Security: a value enters a `<script>` only as a JSON data block.** A value in a script's text is code: on a page
`@verajs/ssr` rendered, the browser runs it, and a value holding `<!--<script>` would make the rest of the page script
text. So a script hole is accepted only when the script is a JSON data block — its `type`, as written in the template,
ends in `json` (`application/json`, `application/ld+json`), with no character reference — for handing state to the
client or for JSON-LD:

```js
html`<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
```

Any other script hole is refused, in every build: by `@verajs/ssr` (`ssr-script-hole`) and by this renderer
(`script-hole`). A template's HTML `<script>` never runs on the live page, but a page saved from the DOM and served again
runs it, and an SVG `<script>` from a template runs in Chromium and WebKit — so an SVG script hole is refused even with
a JSON type. The start tag judged is the one that opened the script, never one found in the script's own text.

**A `<script>` takes no property binding** (`script-property`), a JSON data block's included, HTML or SVG: `.name=${…}`
or `!name=${…}` in the template, or a `.`/`!` spread key. Its properties include its code (`.textContent`,
`.innerHTML`, `.text`…), which would run once the page is saved and served again; the binding is ignored, `@verajs/ssr`
never serves it (it serves no property on a script), and development names it. Bind the attribute instead — every
script property has one: `?async=${…}`, `?defer`, `?nomodule`, `type=${…}`, `nonce=${…}`, `integrity`, `crossorigin`,
`referrerpolicy`, `fetchpriority`, `blocking`. Data goes through the JSON block's text hole above, which escapes it
(`<` as `\u003c`, which JSON reads back unchanged); an object kept on the element itself, or a customized built-in
script's own property (`is=`), has no binding here.

**A `<style>`'s or a data block's text stays text after the page is saved and parsed again.** A browser serializes such
an element's text exactly as it is, so a value written into it as it stands would become markup once the page is saved
from the DOM (`outerHTML`, an editor's publish) and served again. So the renderer and `@verajs/ssr` write the same
bytes: the element's statics and values composed together (a closer can form across a hole), a data block's every `<`
as `\u003c`, which JSON reads back unchanged, and a style's every `</style` as `<\/style`, the same CSS. Hydration
adopts a served text equal to that, and rewrites one that differs.

**A value in a text-only element is text, the same on every tier and the server** — a `<style>`, a JSON block, an HTML
`<title>` or `<textarea>`: nothing for `null`/`undefined`, a list its items' text (nested lists flattened), anything
else `String(value)`. A **template** in a `<style>` or a JSON block is **refused** (`template-in-text`; the server's
`ssr-template-in-text`) — its markup is not text, so `<style>${rules.map(…)}</style>` joins the rules. In an HTML
`<title>` or `<textarea>` the renderer places a template, as it always has, and development warns that it is never
shown there (`template-in-text`); **the server refuses it** (`ssr-template-in-text`). That is a recorded difference: such
a template is a mistake either way, and the server cannot write elements a browser would keep there (it reads that
content back as text). An SVG `<title>` is markup (an integration point), so a template there renders, as the server
renders it.

**A value inside an element whose content is never shown is text that can never become markup** — an `<iframe>`, a
`<noscript>`, and the obsolete `<xmp>`, `<noembed>`, `<noframes>` and `<plaintext>`. The renderer writes each value
there fully encoded (every ASCII character but a letter, digit or `_` as a character reference), so a page saved from
the DOM and parsed again, with scripting on or off, holds no value that ends the element or adds an attribute; an
analytics pixel's URL in a `<noscript><img src=${…}>` reads back intact. A template there is refused
(`template-in-text`). The server writes these values escaped as text, so its bytes differ from the client's, and
hydration rewrites that text rather than adopting it. `@verajs/lite` and `@verajs/static` refuse a value there.


**`.textContent` into a `<style>` is the platform's, not a template hole.** A browser serializes such an
element's text exactly as it is, so a user value written there with `.textContent=${value}` (or any DOM write) becomes
markup the moment the page is saved through `innerHTML`/`outerHTML` and parsed again. Escape `</` in such a value
yourself, or put it in a template hole, which does.

**Security: spread refuses the injection sinks.** The `.innerHTML` posture above rests on the
template spelling being greppable, obviously yours, and reviewable — three properties a spread key
does not have, because spread names arrive at runtime inside a props object that is often built
from data. So `spread()` refuses `.innerHTML`/`!outerHTML` property keys, the `srcdoc` attribute, a `<script>`'s
`src`/`.src` (an SVG script's `href`, `xlink:href`) and every `.`/`!` key on a script,
any inline-handler attribute name (`onclick` and friends, any casing — `on` + Capital with a
function remains the documented event spelling and still works), and — as a template binding is —
a `javascript:` URL on a key a browser navigates (`href`, `.href` and the rest), on the client AND
in the SSR serializer alike. A key's verdict is decided once, when it first appears, not per render. Development builds name each refused key and the sanctioned template spelling.
If you genuinely need one of these dynamically, write the binding in the template where a reviewer
can see it — for `srcdoc`, the property: `.srcdoc=${trusted}`.

## `@verajs/renderer/tag`

An element whose **tag name** is decided at runtime — a heading whose level comes from data, a
component that renders `<a>` or `<button>`.

```js
import { html, tag } from '@verajs/renderer/tag';

const HEADING = { 1: tag`h1`, 2: tag`h2`, 3: tag`h3` };

const H = HEADING[state.level];
renderInto(html`<${H} class="title">${state.text}</${H}>`, host);
```

A template renderer bakes tag names into its statics — that is what template identity *is*, and
what every fast path here depends on. So a runtime tag cannot be a binding: it is spliced into the
statics before the renderer sees the template. Downstream nothing changes. The renderer,
`@verajs/ssr` and hydration all receive an ordinary template and are unaware this entry exists.

Note the `html` import: in a template containing a tag, use the one from here rather than core's.

### In JSX

**A tag is also a component.** A capitalized JSX tag compiles to `H({…})`, and a tag *is* that
function, so the same value works in both notations with no compiler change and no new syntax —
`<{expr}>` is not valid JSX or TSX, and inventing it would break `tsc`, Prettier and every editor.

```jsx
const H = HEADING[state.level];
return <H className="title" hidden={state.muted}>{state.text}</H>;
```

React's names are mapped here exactly as the compiler maps them on a written element, so `<H
className="t" hidden={false}>` and `<h1 className="t" hidden={false}>` mean the same thing. That is
a correctness matter, not an ergonomic one: passed through raw, `hidden={false}` becomes the
attribute `hidden="false"` and any value at all applies it.

`ref` is mapped too — `<H ref={r}>` binds exactly as `<h1 ref={r}>` does. `key` never reaches the
component: `@verajs/jsx` consumes it into `keyed(…)` for both spellings, and a hand-written
`H({ key })` drops it and says so in development, because a key marks a template for reconciliation
and this call *returns* one rather than being one.

**`dangerouslySetInnerHTML` is the one React name a tag cannot honor, and that is a security
property rather than a gap.** A tag reaches its element through `/spread`, whose names are only
known at runtime — which is exactly what makes that sink unreviewable — so `/spread` refuses
`.innerHTML` outright. Write the element directly, with the value sanitized first:

```js
renderInto(html`<${H} .innerHTML=${trusted}>`, host);
```

`tests/jsx-component-equivalence.test.mjs` drives every one of these both ways, compiled and
rendered, and compares the DOM — because the name-level pin that preceded it passed for the entire
life of three defects.

### What to know

- **A string can never become a tag.** Only another tag may be interpolated, so the set of tags an
  app can produce is fixed by its source. That is what keeps a tag out of reach of a request — the
  same reasoning as there being no `unsafeHTML` — and it is what bounds the cache below.
- **Each tag is its own template.** Switching tags rebuilds the subtree, which is correct: the
  element genuinely changed. Within a tag it updates in place like anything else.
- **The cache is per call site.** Spliced statics hang off the call site's own `strings` array, so
  two template literals in the source are two entries however identical they look. Right for real
  code, where a template lives at one place in a render function — and the thing that catches people
  writing tests for it.
- HTML only. There is no `svg`/`mathml` equivalent yet.

<!--size:tag.gzip-->2.71 KB<!--/size:tag.gzip--> gzipped, which includes `/spread` — the factory
needs it to apply props whose names it cannot know. Additive, like `/spread` and unlike the other
entries: it inlines no renderer internals, so it is safe alongside any of them.

This entry also exports `jsxName` and `BOOLEAN_ATTRIBUTES`, **which are not API for applications.**
They are the table this entry uses to map React's names, and `@verajs/jsx` carries its own copy
deliberately — the two are build-time and runtime, and a shared package would be a dependency where
a test does the job. `tests/jsx-name-mapping.test.mjs` asserts the two agree on every key, and it can
only do that against the built artifact, which is why they are exported at all. Read them if you are
writing something that has to agree with both; do not build on them:

```js
import { jsxName, BOOLEAN_ATTRIBUTES } from '@verajs/renderer/tag';

jsxName('className');              // 'class' — the runtime half of the React-name mapping
BOOLEAN_ATTRIBUTES.has('disabled'); // true — the names the tag entry toggles rather than assigns
```

## Extending it — `_$apply$` and `_$child$`

The renderer holds no directive system. It holds a **protocol**, at the two positions worth
extending, and everything built on it is an ordinary package the renderer knows nothing about —
`@verajs/renderer/spread` is the proof, at 25 B of protocol in this bundle and its own weight only
for apps that import it.

| position | brand | called as |
| --- | --- | --- |
| element — `<div ${value}>` | `_$apply$` | `value._$apply$(element, part, untracked, adopting)` |
| child — `<div>${value}</div>` | `_$child$` | `value._$child$(part, previous, adopting)` |

`adopting` is `true` exactly once, while `hydration` adopts server markup: leave form state
alone, and adopt what the server rendered at the position or replace it — an applier that ignores the flag
renders, which replaces. (`untracked` is how an applier runs someone else's code without subscribing the
render — see core's `untrack`.)

A child-position value carrying `_$child$` applies itself. It is handed the part and whatever it
returned last time **at that part**, and calls `part._$commit$(value)` to render content. That is
the whole surface: `until()` is nine lines against it.

Both kinds apply **mid-commit** — `_$apply$` has to, because properties must reach an element before it
is inserted and upgraded. So an element an applier receives may not be in its document yet: a template
with no custom element is cloned from the browser's inert template document and inserted after its
values commit. Read the realm lazily (`element.ownerDocument.defaultView` when it is needed, not at apply
time), or use a ref, which runs once the element is in place.

```js
/** Hoisted — the applier's identity is its own continuity key. */
function applyUntil(part, previous) {
  if (previous && previous.promise === this.promise) return previous;
  if (previous) previous.live = false;
  const state = { promise: this.promise, live: true };
  part._$commit$(this.placeholder);
  this.promise.then((value) => { if (state.live) part._$commit$(value); });
  return state;
}
const until = (promise, placeholder) => ({ _$child$: applyUntil, promise, placeholder });

renderInto(html`<p>${until(fetchUser(), html`<em>loading…</em>`)}</p>`, host);
```

Three rules, each of which is a real trap:

- **Hoist the applier.** Written as an object-literal method it is a new function per call, so the
  part can never recognize it and `previous` is always `undefined`. Its identity is what keeps two
  appliers at one part from reading each other's state.
- **Continuity lives in the return value**, not in an applier instance. That is what makes this a
  protocol rather than a framework — no base class, no `directive()` factory, no lifecycle.
- **Teardown is opt-in, on the applier.** `applyThing._$detach$ = (previous) => …` is called with
  whatever the applier last returned, when the subtree holding it is removed — replaced, dropped
  from a keyed list, or shrunk out of an unkeyed one. Declaring it is what arms the walk; an applier
  that does not declare it costs nothing, and neither does an app with no such applier anywhere.

  It **notifies, it does not defer**. The nodes are already going. To hold content on screen while it
  animates out, do not remove it: an applier owns what it commits, so it can simply not commit the
  removal until it is ready — see *Deferring a removal* below.
- **Why declaring `_$detach$` is what arms it:** `_clear` bulk-removes DOM — when the part owns
  its parent, one `parent.textContent = ''`, which is what makes clearing a 1 000-row table ~5 ms
  against lit-html's ~22 ms. Notifying nested appliers means walking the part tree on removal,
  which is exactly the per-node work that fast path exists to skip — so the walk runs only once
  something, anywhere, has declared teardown, and an app with none pays nothing.

### Deferring a removal

An applier owns the content it commits, so an exit animation needs nothing from the renderer — it
just does not commit the removal until the animation has finished:

```js
function applyTransition(part, previous) {
  const next = this.value;
  const state = previous ?? { shown: undefined, timer: null };
  if (next != null) { part._$commit$(next); state.shown = next; return state; }
  if (state.shown != null && state.timer === null)
    state.timer = setTimeout(() => { state.timer = null; part._$commit$(null); }, 300);
  return state;
}
const transition = (value) => ({ _$child$: applyTransition, value });
```

This works for a child position and for a whole list committed as one value. It does **not** work for
one row inside a keyed list: that row's removal is decided by the reconciler, and nothing inside it
is asked.

Both names survive minification by construction: the renderer mangles `/^_[a-z]/`, and `_$…$` does
not match it. `tests/minification-contracts.test.mjs` holds that.

The check costs the hot path nothing: it sits after the template branch, and a template — the
common object at a child position — returns before ever reading it, so only arrays, nodes and
appliers pay a property read. Measured with no runtime difference distinguishable from noise.

The whole protocol is **134 B gzipped** (measured 2026-09-28 by deleting it and rebuilding) — the
check, the two fields holding an applier's state and whose it is, the save/restore in `_$commit$` that
stops an applier's own rendering from destroying its continuity, running a commit that arrives after
the render returned as a render of the container that attached it (so it builds in that container's document and
its refs run once it is done), and the `_$detach$` call.

## Animating things in and out

There is no transition component, and none is needed — but the shapes are worth knowing, because
one of the obvious ones does not work in every engine.

**Fading on `?hidden`.** The framework's own advice is to prefer a stable shape with `?hidden=${…}`
over swapping subtrees, and that is also what makes an exit transition possible: the element is
still there to animate.

```css
.fade          { opacity: 1; transition: opacity 200ms, visibility 200ms; }
.fade[hidden]  { display: block !important; opacity: 0; visibility: hidden; }
```

The `display: block` is load-bearing — it overrides the user agent's `[hidden] { display: none }`,
which would otherwise remove the element from rendering instantly with nothing to fade; it says `!important`
because a page with `@verajs/directives` has that rule with `!important`. So is
`visibility: hidden`: an element that is only transparent can still be tabbed into and is still read
aloud. In the transition, it stays visible until the fade is over.

**Do not reach for `transition-behavior: allow-discrete` on `display` for this.** Measured
2026-08-24 across all three engines, transitioning `display` with `allow-discrete`: Chromium and
WebKit fade correctly, **Firefox jumps straight to `display: none`** and no transition runs. All
three report `CSS.supports('transition-behavior', 'allow-discrete')` as `true`, so the feature test
does not tell you. The shape above behaves identically in all three.

**Animating a removal**, where the element really does leave the render, is the browser's job. The View Transitions API
takes a picture of the page before and after a change and moves between the two, so the row that went can fade while
those below it slide up. One function goes round the state change:

```js
import { flush } from '@verajs/core';

const removal = (change) => {
  const commit = () => {
    try { change(); } catch (error) { reportError(error); }
    flush();
  };
  const still = document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !('types' in (window.ViewTransition?.prototype ?? {}))) return commit();
  document.startViewTransition({ update: commit, types: ['removal'] }).ready.catch(() => {});
};

// in the row: @click=${() => removal(() => { state.rows = state.rows.filter((row) => row.id !== id); })}
```

and the look is CSS, for a list written `<div class="list">` with `keyed()` rows of class `row`:

```css
:root:active-view-transition-type(removal) { view-transition-name: none; }
:root:active-view-transition-type(removal) .list:not(:has(> :nth-child(101))) > .row {
  view-transition-name: match-element;
  view-transition-class: row;
}
:root:active-view-transition-type(removal)::view-transition { pointer-events: none; }
::view-transition-group(.row) { animation-duration: 200ms; }
::view-transition-old(.row):only-child { animation: 200ms both row-out; }
::view-transition-new(.row):only-child { animation: none; }
@keyframes row-out { to { opacity: 0; translate: 1rem; } }
```

- **The rows must be keyed.** Without `keyed()` a list is matched by position: the last element is the one that leaves,
  and the wrong row fades.
- **`match-element` names each row for you**, only while a removal runs. The first rule takes the page itself out of the
  picture, so nothing else cross-fades and the rest of the page can be pressed meanwhile; a moving row cannot.
- **`flush()` settles the DOM inside the change**, which is where the browser looks for the new state. `change` runs a
  moment after the press, so read the state inside it. The `try` is there because an error thrown in it would reach
  the console twice in Chromium and Firefox, and never in WebKit.
- **Keep the limit of 100 rows.** Chromium's cost grows faster than the list: from press to first frame, 100 named rows
  took 55 ms, 500 took 1.8 s and 1,000 took 10 s, the page frozen meanwhile (headless, 2026-12-23). In a longer list the
  row goes at once.
- **Keep the `::view-transition-new` rule.** Without it a row added by the same change fades in on top of any entrance of
  its own, and so does every row of a list that has just come down to 100.
- **A second removal cuts the first short**: its rows jump to their places and move from there. Both land. With reduced motion, in a hidden
  tab or in an engine without transition types, the row goes at once.
- In Firefox, a row still playing its own entrance when another is removed slides to where the entrance had it, then
  jumps to its place.

**Rows in a shadow root** are out of reach of the component's own styles here, since the rule starts at `:root`. Give each
row `part="row"` and name the part in the page's stylesheet, in place of the second rule:

```css
:root:active-view-transition-type(removal) row-list::part(row) {
  view-transition-name: match-element;
  view-transition-class: row;
}
```

This form cannot count the rows, so leave the `part` off when the list is longer than 100.

**Or keep it in state.** Mark the row `leaving`, animate, then drop it. Vue's `<Transition>` is sugar over exactly this.
It works at any length and in every engine, and the row stays in the page until you drop it.

## Absent on purpose

Directives other renderers ship, and what replaces them here.

| Elsewhere | Here |
| --- | --- |
| `repeat()` | `keyed()` |
| `cache()` | `hold()` |
| `signal()` | an element-position expression, `<input ${myRef}>` |
| `ifDefined()` | built in — `null`/`undefined` remove an attribute |
| `classMap()` / `styleMap()` | build the string: `class="base ${extra}"` |
| `guard()` | reactivity already skips unchanged work |
| `until()`, `asyncReplace()` | render a loading state and re-render from an effect — or nine lines against [`_$child$`](#extending-it--_apply-and-_child) |
| `unsafeHTML()` | `.innerHTML=${trusted}`, above |
| `literal()` / `static-html` | [`/tag`](#verajsrenderertag) — and a tag doubles as a JSX component |
| `live()` | [`!name`](#name--a-live-property) — a sigil, for the case that needs it |

## Types

`TemplateResult` is exported for annotating what a template function returns. The rest of the
surface is inferred.

## For AI assistants — and anyone who wants the whole API on one page

The repository root's [`llms.txt`](../../llms.txt) is the complete, hand-maintained API
reference for every package, written to be pasted into a model's context window: full export
tables, the buildless CDN and JSX recipes, semantics that differ from other frameworks, and the
mistakes that come up most. Its recipes are executed by the test suite, so they stay honest.

## License

MIT
