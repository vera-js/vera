# @verajs/hooks

Headless behavior for Vera components: keyboard models, dismissal, ARIA wiring, ordering and windowing, the hard parts
of a widget with no markup and no styles. Components and directives are built on them; anyone building their own
component gets the same contracts without re-deriving them.

One package, one entry per hook: `@verajs/hooks/<hook>`, each its own file (`dist/vera-hooks-<hook>.min.js`), so a
page loads only the hooks it uses. No hook registers an element or does anything at import.

```sh
npm i @verajs/hooks
```

Only `@verajs/hooks/selectable` imports `@verajs/core`, so core is an optional peer: an app that uses selectable installs it
too (`npm i @verajs/hooks @verajs/core`), and the other hooks need nothing.

| Entry | What it does |
| --- | --- |
| `@verajs/hooks/anchor` | a layer placed on its target while open |
| `@verajs/hooks/announce` | what a screen reader hears, through one live region per document |
| `@verajs/hooks/focus-handoff` | the focus goes on to the next row when its own leaves the list |
| `@verajs/hooks/labeled` | a control wired to its label, hint, count and errors |
| `@verajs/hooks/light-dismiss` | outside-press and Escape dismissal |
| `@verajs/hooks/roving-focus` | one tab stop for a group, moved by the arrow keys |
| `@verajs/hooks/selectable` | the select behavior, with no trigger |
| `@verajs/hooks/sortable` | items put in order by drag, keys or buttons |
| `@verajs/hooks/typeahead` | type to jump |
| `@verajs/hooks/virtual-range` | which rows of a long list to render |

## `@verajs/hooks/anchor`

`anchor`: a headless Vera hook.

- **What it writes, while open (measured):** the layer's inline `position`, `left`, `top`, `right`, `bottom`, `margin`, and the
  caps `max-height`, `max-width`, `min-width` and `min-height`. A page's own inline value for any of these is overridden
  while the layer is open, and `close()` and `release()` put back exactly what was there, priority included.
- **Two paths, one placement.** By default the hook measures. With `positioning: 'auto'` or `'css'`, where the engine
  has CSS anchor positioning (Chromium, Firefox and WebKit today), the layer and its target share a root, and the
  options ask for nothing CSS cannot do, the engine places the layer: the hook
  writes `position-anchor`, `position-area`, `position-try-fallbacks`, `inset: auto`, `margin` (the offset on the
  side facing the target) and, for `size: 'match'`, `anchor-size()`, and adds a name of its own to the target's
  `anchor-name` list, measuring nothing and listening to nothing while open; several layers on one target close in any order, each taking out only its own name. Elsewhere it measures. Where the two
  differ: **`padding` holds only when measured** (on the CSS path the viewport's edge is the limit); `squeeze`,
  `shift: false` and `flip: false` always measure; **`data-placement` is written only when measured** (nothing tells a script which
  fallback the engine took); and with both sides too small the engine keeps the preferred side, where the measured path
  takes the roomier one. A centered placement spans the whole side and is centered by `anchor-center`, so its
  fallback can fire. **`positioning` picks:** `'measured'` (the default) always measures. `'auto'` lets the engine
  place the layer, and measures that open instead where the engines would not land where the measured path does: a
  transform, `translate`, `scale`, `rotate`, `filter`, `backdrop-filter` or `perspective` on the target or any box
  above it in the flat tree, a slotted target's slot included (Firefox anchors to the untransformed box), or a target partly outside the viewport (Chromium and WebKit
  keep the layer on the target's edge, past the viewport), both read at `open()`. `'css'` always lets the engine place
  it, those two differences included. **Which to pick:** the measured path opens fastest and does nothing while open
  on a page that does not scroll or resize, but re-places the layer once a frame while it does. The CSS path opens
  slower (the engine's own layout, and for `'auto'` its checks) and does nothing while open. Pick `'auto'` for a layer
  that stays open over a page that scrolls or resizes.
- **The layer's own `max-height` and `max-width` still hold.** They are read at `open()`, and a squeeze only makes the
  layer smaller than they allow. A percentage is taken of the window when the layer is placed. **Limit:** one the engine
  leaves as a formula with a percentage in it (`calc(50% - 8px)`) holds too, but the place is worked out without it.

**`size: 'match'`** makes the layer at least as long as its target on the side it is attached to, and follows it. Wider content still
makes it wider, and content that becomes narrower lets it go back. A layer with `box-sizing: content-box`, as a bare
popover is, has its padding and borders on top of the target's length: give it `border-box` to match exactly.

**A transform of the layer's own** (the scale it enters by): a popover or a modal dialog is placed as without it. Outside the top layer it is read as its
container's, so there put it on a child of the layer.

## `@verajs/hooks/announce`

`announce` and `want`: what a screen reader hears when something changes that the user did not move focus to (a save,
a count, a load), through one live region per document.

```js
import { announce, want } from '@verajs/hooks/announce';

announce(form, 'Saved');                                   // said once, politely
announce(form, 'Card declined', { politeness: 'assertive' }); // interrupts: only for errors that block the user
announce(field, `${left} characters left`, { key: 'count' });  // a key keeps the last of a burst

const loading = want(spinner, 'Loading', { done: 'Loaded' }); // said once after a short settle window,
loading.release();                                         //   unless released (a fast load says nothing)
```

- **One region per document.** The first announcement creates a visually hidden `<div aria-live>` on the document's
  `body` (a second, `assertive`, one only when asked) and keeps it for the document's life, so any number of
  components never stack regions. An iframe and a popped-out window each have their own. Two copies of this hook on
  one page share one region and one settle window (two regions would speak every announcement twice).
- **Every message is heard, in the order asked.** Each one is added to the region as its own node a moment after the
  call, after every message asked for before it (the first into a new region waits a little longer, and the rest wait
  behind it), and the region speaks only what is added (`aria-relevant="additions"`), so two different messages in one
  moment are both said, and the same text twice is said twice. A `key` collapses announcements within that moment to
  the last one (moved to the back, so it follows the others), and a keyed message replaces that key's earlier one, so
  a count ticking while typing keeps one node. A message is removed from the region a few seconds after it was added;
  a removal is not spoken.
- **Modals.** While a modal `<dialog>` is open everything outside it is inert, and a screen reader does not speak an
  inert region, so the hook speaks from a region inside the topmost open modal: the one holding focus (`showModal()`
  moves focus into the dialog it opens), else the last open one in the document. **Limit:** if focus has fallen to
  `body` (the focused element was removed) and an earlier-in-the-document dialog was opened last, the hook can pick the
  lower one.
- **`want(element, label, { done })`** says `label` once when its window (~150 ms) closes, if some connected element
  still wants it then. A label whose elements were all released, or have all left the document, is dropped. Many
  elements wanting one label in one window say it once.
- **A said label is one load until it ends**, whichever elements hold it: an element that wants it later joins
  silently, so a framework that replaces its spinner with a new element on every render says it once. The load ends a
  settle window after its last holder is released or has left the document (a replacement inside that grace is the
  same load), and `done`, if given, is said then; the first `done` given for a label wins. One holder still on the
  page keeps the label's load running, so a second load with the same label says nothing: give two loads two labels.
- **`release()` when the element leaves for good.** A holder gone from the document and not released at a window's
  close is read as an abandoned load: it ends (its done text) and a new element wanting the label is a new load, said
  again. Core components release from an effect's cleanup, which runs as the element is removed. **Limit:** under a
  scheduler that runs effects late (`frameBudget`, a long task), a replacement arriving more than a settle window
  after its predecessor left is a new load: the done text, then the label again.
- **`change(label, { done })`** goes on with the same wait by another label: the old one ends with no done text, the new one is
  said (at once where the old one was), and the new `done` is the wait's. `release()` and a new `want()` are two loads, so they say
  the first one's done text between. Where another element holds the old label too, it stays that element's.
- **Inside an `aria-busy="true"` owner, or one with `data-vera-speaks`** (any composed ancestor, read when the window closes) nothing is said: the
  owner speaks for what is busy inside it. Write `data-vera-speaks` on any element that says its wait itself, for as long as it does; it changes nothing else. `underBusy(element)` is that test, for a component that needs it too.
- **A page that empties `body`** (a router swap) gets its region back on the next announcement, still exactly one.
- **Says nothing, and throws nothing,** for an element whose document has no window, and **queues nothing in a hidden
  tab**: an announcement nobody is there to hear is stale by the time they return.
- **Writes text only** (`textContent`): a string is never markup.
- **The shared record:** the region and the settle window live on the document under `Symbol.for('vera.announce')`, a
  shape declared for life that only grows, so every copy of this hook reads every version of it.

## `@verajs/hooks/focus-handoff`

`focusHandoff`: a list that someone works through (approve, dismiss, archive). When the row with the focus leaves, the focus goes on to the next one. Without it the
focus falls to the start of the page, and whoever uses keys or a screen reader begins again after every row.

```js
import { focusHandoff } from '@verajs/hooks/focus-handoff';
import { announce } from '@verajs/hooks/announce';

const handoff = focusHandoff(list, {
  items: () => list.querySelectorAll('li'),
  empty: () => heading, // <h2 tabindex="-1">: where the focus goes when no row is left
  onLeave: (left) => announce(list, left === 0 ? 'Nothing left to review' : `${left} left`),
});
handoff.release();
```

- **Where the focus goes.** To the next row that is still there, else to the last one before it, else to `empty`. In that row it goes to the control at the same place among
  the row's own, so Approve goes on to the next Approve; where that cannot take it, to the first that can. `target(row, was)` answers another.
- **One press acts on one row.** Whoever holds Enter would go on to press the next row's button, and the next. The key that is down when the focus moves does nothing more until it is let go.
- **Focus a person took elsewhere stays there**: on another element, or on nothing after a press beside the list. `onLeave` is still called.
- **A row that leaves after a wait** hands on too. Your button may be `disabled` meanwhile, which drops its focus: the row keeps its place, and the button has its focus again if it is enabled and the row stays.
- **`onLeave(left, gone)` is called where there are fewer rows than before**, however many left at once, and not where a list was only drawn anew. Rows that are taken out and put in again in one turn have
  not left. **An `id` on each row makes it exact** where your framework makes new elements: a row with the `id` of an old one is that row. Without ids, a list drawn anew has the focus on the row at the old place.
- **Rows added as one leaves**, as in a queue that fills: the order before the change decides, so the focus goes to the old next row and not to a new one in between.
- **A row that leaves by an animation** has left when `items` leaves it out: `list.querySelectorAll('li:not([data-leaving])')`.
- **`list` is the element the rows are in**, there from before the first one to after the last. Changes in it are seen by a `MutationObserver`, attributes too, and `items` is read after each turn with one.
- **Only a focus that was in a row is handed on.** A button beside the rows ("Approve all") that goes with the last one is yours: `onLeave` is called for the rows whoever has the focus, so move it there where `left` is 0.
- **Where a press gives no focus** (Safari's buttons), there is none to hand on, and the hook takes none.

## `@verajs/hooks/labeled`

`labeled`: wires a control to its label, hint, count and errors through the platform's own id references, and gives
back exactly what it found.

```js
import { labeled } from '@verajs/hooks/labeled';

const wiring = labeled(input, { host: field, label, hint, count, errors: [required, tooLong] });
wiring.show(required); // described, and aria-invalid="true"
wiring.show(null);     // no error shown
wiring.release();      // every attribute back as it was found
```

- **Named the native way.** A labelable control (`input`, `select`, `textarea`, `button`, `meter`, `output`,
  `progress`, or a form-associated custom element) is named by `label[for]`; any other focus target (a `role=combobox`
  part) by `aria-labelledby`. Hint and count are always in `aria-describedby`; an error joins it only while shown.
- **`host` is your component's element.** When two components wire the same control, the one whose host is nearer the
  control owns the wiring, whatever order they ran in; a farther caller gets a handle that does nothing. The same host
  wiring again replaces its own wiring, so after a re-run setup the newest handle is the live one.
- **Ids.** An element that has an id keeps it. One that has none, and is referenced, gets `vu<n>` from one counter
  shared by every copy of the library on the page. The control itself gets an id only when `label[for]` needs one. A
  number already used in the control's root is skipped, **at wiring time only**: an element you insert later with the
  same id still collides, so ids are unique on a best-effort basis.
- **Release.** `release()` puts back every value it replaced and removes only the tokens it added, so a token your page
  adds meanwhile survives. Wiring that was already there when the hook ran (a server render's ids and references, after
  hydration) was not added by this call, so it stays.
- **Wire a form-associated element after its upgrade** (`await customElements.whenDefined(tag)`): before it, the
  element is not labelable yet, so it is named through `aria-labelledby`, and stays so.
- **Never decide "is this labeled" from `control.labels`.** Firefox 153 kept a `labels` list it had handed out stale
  when a `for` was set afterwards (Firefox 159 updates it; the versions between are unmeasured), and a server DOM may not
  have `labels` at all. The hook compares each label's `for`.
- **Development warns** (each code is in `diagnostics.json`): a part in a different root from the control is not wired
  (an id reference cannot cross a shadow boundary); an id with whitespace cannot be a token; a control left with no
  accessible name, once per control.

## `@verajs/hooks/light-dismiss`

Outside-press and Escape dismissal for a widget's open region, headless: no markup and no styles.

```js
import { lightDismiss } from '@verajs/hooks/light-dismiss';
```

- **`lightDismiss(element, onDismiss)`**: installed only while activated; recognizes the element's own subtree
  through `composedPath()` (correct across shadow boundaries); releases its document listeners on unmount through
  core's cleanup contract. It returns `{ activate, deactivate }`, both idempotent and cheap, so a widget calls them on
  every open and every close.

A whole page, from opening a panel to an outside press closing it:

<!-- recipe -->
```js
import { lightDismiss } from '@verajs/hooks/light-dismiss';

const panel = document.createElement('div');
panel.textContent = 'Filters';
panel.hidden = true;
document.body.append(panel);

const dismiss = lightDismiss(panel, () => {
  panel.hidden = true;
  dismiss.deactivate();
});

panel.hidden = false;
dismiss.activate(); // on every open

document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); // a press outside closes it
```

The element may be any `HTMLElement`; `LifecycleElement` is the type of one core's `init()` sets up.

An Escape pressed while text is being composed (an IME) is left to the input method.

**One region at a time.** With two open at once, one inside the other or side by side, a single Escape closes both in a browser
that has no `CloseWatcher`. For a layer inside a layer use the platform's `popover` or `<dialog>`: a region of this hook inside
one of those closes first, and the next Escape closes the layer.

An Escape that closes the region goes no further than the element, so a form around it that closes on Escape stays open. Where
the engine has `CloseWatcher`, a page's listener still hears it in the capture phase, or with the focus outside the element.

It imports nothing from `@verajs/core`: it reaches core only through the element's structural cleanup contract.

## `@verajs/hooks/roving-focus`

`rovingFocus`: one tab stop for a group of items (a toolbar, a radio group, a tab list), moved by the arrow keys, Home
and End, the roving tabindex of the ARIA Authoring Practices.

```js
import { rovingFocus } from '@verajs/hooks/roving-focus';

const roving = rovingFocus(toolbar, {
  items: () => [...toolbar.querySelectorAll('button')],
  orientation: 'horizontal', // or 'vertical', or 'both' (a radio group answers all four arrows)
  onMove: (item) => {},      // after an arrow, Home or End moved focus (a radio group selects here)
});
roving.focus(button); // makes it the tab stop and focuses it
roving.refresh();     // after you add or remove items while focus is elsewhere
roving.refresh(button); // the same, and makes it the tab stop without focusing it (where Tab should land)
roving.release();     // both listeners gone, every tabindex back as it was found
```

- **One tab stop.** The hook owns `tabindex` on the items while they are in the group: `0` on the active one, `-1` on
  the rest, so Tab enters the group once and the next Tab leaves it. **An item's own `tabindex` is overwritten** while
  it is in the group (one owner per attribute); it is put back when the item leaves the group, or at `release()`.
  An item that had none loses focus by that (in Chromium at once), so do not release a group to make it anew while focus is in it: `next` can answer differently.
- **Keys.** Right and Left for `horizontal`, Down and Up for `vertical`, all four for `both`; Home and End go to the
  first and last reachable item. In right to left (`dir="rtl"` on the group or an ancestor) Left and Right swap; Up and
  Down never do. Direction is read at each key, so a `dir` change is followed with no observer. `wrap` (default `true`)
  continues past an end at the other. Tab, Space, Enter, and every key with Alt, Ctrl or Meta held, are left to the
  platform; a key the hook handles is `preventDefault`ed.
- **`orientation` is required**: `aria-orientation`'s default differs by role (toolbar, tablist and menubar are
  horizontal; listbox, menu and tree vertical), so the hook does not guess, and the type asks.
- **Skipped items.** By default a `:disabled` item is passed over and an `aria-disabled` one stays reachable, as the APG
  asks. Pass `skip` to choose; it is read on every key, so an item disabled later is skipped from then on.
  While every item is `:disabled` each has `tabindex="0"`, which the browser passes over, so the group can be entered as
  soon as any is enabled, with no `refresh()`.
- **Items change.** `items` is a function, read on every key and on `focusin`. Focus arriving in the group by pointer
  or by script makes that item the tab stop and gives every other item `-1`, so a natively focusable item you added
  meanwhile is never a stray stop; call `refresh()` when you change items while focus is elsewhere. When the active item
  is removed or becomes skipped, the next arrow moves to the **first** reachable item, whichever way it points.
- **Keys an item keeps.** `keeps(item, event)`, read before each move, lets the focused item keep a key: a toolbar's
  text field keeps Left and Right while its caret can still move that way, and the next one leaves the field. A kept
  key is not `preventDefault`ed. By default no item keeps a key.
- **Items in lines of several** (a grid of pictures that wraps): `orientation: 'both'`, `wrap: false` and `next: gridNext`, imported from here. Up and Down go
  to the item of the next line whose middle is nearest, by the boxes as they are drawn at the key; Left and Right go on from line to line. The items must stand in the
  order of the document, and those of one line must overlap in height. `next` can be
  a function of your own: it answers an index, or `undefined` to leave the key to the group.
- **Nested groups.** Each group acts only when the focused element is one of its own items, so an inner group's keys
  and focus never move the outer one. A group inside an open shadow root works (the focused element is read through the
  event's composed path).
- **Writes `tabindex` only**: never text, markup, or any other attribute.
- **Development warns** (each code is in `diagnostics.json`) when a group has no reachable item, so no tab stop: once,
  until one is reachable again. It also warns when `focus()` was handed an item that is skipped or not in the group,
  which did nothing.

## `@verajs/hooks/selectable`

The select behavior, headless: no markup and no styles. `@vera-components/select` is built on it; anyone building
their own component gets the same contracts without re-deriving them.

```js
import { selectable } from '@verajs/hooks/selectable';
```

It needs `@verajs/core` installed beside it: its state is a core store.

- **`selectable(element, config)`**: options, filtering, single/multi selection, the keyboard walk (disabled rows
  skipped, wrapping), typeahead (`typeahead(character)`, one buffer per control), and open/close with dismissal
  (`@verajs/hooks/light-dismiss`). No trigger: a host with a combobox trigger keeps its own (`<vera-select>` does), and
  `config.changed` is called synchronously at every write that changes what a trigger shows, so markup the host does
  not render can be restamped in the same task. State is a `createStore` store, so a host template that reads it re-renders on
  exactly what it read.

A whole page, a picker with its own markup:

<!-- recipe -->
```js
import { wire, init, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { selectable } from '@verajs/hooks/selectable';

wire([renderer]);

class FlavorPicker extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      const select = selectable(this);
      select.setOptions([
        { value: 'vanilla', label: 'Vanilla' },
        { value: 'pistachio', label: 'Pistachio' },
      ]);

      return () => html`
        <button type="button" role="combobox" aria-haspopup="listbox" aria-controls="listbox"
          aria-expanded=${String(select.state.open)}
          @click=${() => (select.state.open ? select.close() : select.open(false))}
          @keydown=${(event) => {
            if (select.state.open) select.handlers.onMenuKeydown(event);
            else if (event.key === 'ArrowDown' || event.key === 'Enter') (event.preventDefault(), select.open());
            else if (event.key.length === 1) select.typeahead(event.key);
          }}>
          ${select.state.value[0]?.label ?? 'Pick a flavor'}
        </button>
        <ul id="listbox" role="listbox" ?hidden=${!select.state.open} @click=${select.handlers.onListClick}>
          ${select.matches().map((option, index) => html`
            <li role="option" data-index=${index} aria-selected=${String(select.chosen(option))}>${option.label}</li>`)}
        </ul>`;
    });
  }
}
customElements.define('flavor-picker', FlavorPicker);
document.body.innerHTML = '<flavor-picker></flavor-picker>';
```

`@verajs/core` and `@verajs/hooks/light-dismiss` stay external in every build: a controller's stores must live in the
same core the app renders with. On a CDN page the import map resolves them; under a bundler the dependency dedupes.

## `@verajs/hooks/sortable`

Items of a list, or of several lists, put in order by their user: by drag, by keys, by a press on a handle and then on a place, and by "earlier"
and "later" buttons. Headless: no element, no styles, no words.

```js
import { sortable } from '@verajs/hooks/sortable';
```

- **`sortable(host, options)`** serves the host's lists and returns the release. Each is a `<ul>` or `<ol>`, its items its
  `<li>` children (one marked `data-vera-part="empty"` is no item), its controls `<button>`s marked `data-vera-part="handle"`, `"earlier"` or `"later"`.
  The host has `data-vera-sortable` while it is served: a control in another served host inside this one is that one's.
- **`lists()`**: the lists now, in the order Left and Right cross them (with one list those keys are not used).
  **`takes(list)`**, optional, answers false for a list that takes nothing from another.
- **`say(message, item, control, place, count, list)`**: `message` is `lifted`, `moved`, `dropped`, `canceled` or `refused` (let go
  over a list that takes nothing: `list` is that one, and the place is the one it went back to); `place` is from 0, among the
  items shown in `list`. The component finds the words and announces them.
- **`before(change)`** answers false where the page moves its own data, and **`after(change)`** follows a change made here:
  `{ item, from: { list, index }, to: { list, index }, reason }`. **`flat()`**, development only: the items stand side by side, which a drag does not follow.

While an item is held the host has `data-vera-sorting` (`pointer` or `keyboard`), the item `data-vera-lifted` and its handle `aria-pressed="true"`, so a screen reader hears the state on the handle itself; the handle's own value comes back at the end. The component's
sheet brings what a drag needs: `touch-action: none` on the handle, the lifted item above the others, and `overflow-anchor: none` on the host and all in it while an item is held. The document
changes once, at the end, by `moveBefore` where the engine has it.

Where the page cancels and its framework makes the item anew, the item with the same `id` is taken for it: it is named in
what is said, and gets focus back.

It imports nothing from `@verajs/core`.

## `@verajs/hooks/typeahead`

`createTypeahead()`: type to jump, as the APG prescribes for a listbox or a menu.

Printable characters accumulate for half a second (the native `<select>`'s window). Each one moves the highlight to the
next enabled row whose label starts with the buffer, wrapping. One letter pressed again cycles that letter's matches
instead of searching for a doubled prefix; a real prefix (`ch`) narrows without moving off a row that still matches.
`warm(now)` says whether the user is mid-word, when Space is a character ("New York") rather than an action. For a list of numbers or times,
`createTypeahead({ doubled: true })` first looks for a doubled character as a prefix: "22" finds 22:00.

It is pure: a buffer, the caller's clock and the caller's rows, with no store and no DOM. One instance serves every key
path of one control, so a word typed across a focus move stays one word.

```js
import { createTypeahead } from '@verajs/hooks/typeahead';

const typeahead = createTypeahead();
const rows = [{ label: 'Apple' }, { label: 'Cherry' }, { label: 'Chestnut', disabled: true }];
const next = typeahead.type('c', performance.now(), rows, 0); // 1: Cherry
```

## `@verajs/hooks/virtual-range`

Which rows of a long list to render, as arithmetic over their sizes. It touches no page: a list, a table, a tree or a row that runs
sideways feeds it numbers and renders what it answers.

```js
import { createVirtualRange } from '@verajs/hooks/virtual-range';

const rows = createVirtualRange({ count: 100000, estimate: 40 });
rows.measure(3, 72);
rows.range({ top: 4000, height: 600, travel: 1 }); // { start, end }, end is one past the last
```

- **`count`, `estimate`, `overscan`** (4): a row nobody has measured has the estimate's size; `overscan` rows more are rendered at each side
  of what is seen, half as many on the side the scrolling leaves (`travel: 1` or `-1`).
- **`measure(index, size)`** answers by how much the size differs from what was taken for it, which is what moves the rows after it. Measure
  from a row's top to the next row's top, so margins and gaps are in it. A size of 0 (not laid out) changes nothing.
- **`splice(at, removed, added)`**: rows went and came; the others keep their sizes.
- **`offsetOf(index)`**, **`indexAt(offset)`**, **`total()`**, **`count`**.

A measure, an offset and an index each cost the logarithm of the count; a splice is one pass over it. Sizes may be fractions.

It imports nothing from `@verajs/core`.
