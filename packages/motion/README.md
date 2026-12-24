# @verajs/motion

Motion as one attribute. `data-vd-motion` on an element says what it does (a reveal as it scrolls into view, a scrub
along the scroll or the pointer), and the package compiles it to CSS; a server renderer writes the same CSS, so the first
paint is already right. Its modules are wired into the `@verajs/directives` kernel through its public `wireDirectives`,
and `@verajs/directives` carries no motion.

```sh
npm i @verajs/motion @verajs/directives
```

Directives is an optional peer: `./starter` and `./starter-lite` hold the kernel inside them, and `./ssr` and `./host-ssr`
need none, so a page or a server that uses only those installs `@verajs/motion` alone.

On a vera page, wire the whole motion bundle into the directives kernel in one entry:

```js
import { wireDirectives } from '@verajs/directives/core';
import { motion } from '@verajs/motion';

wireDirectives([motion({ play: 0.6 })]);
```

**`wireDirectives` comes from `@verajs/directives/core`**, never from the full `@verajs/directives`, which hands a module no kernel.
Development refuses it by name (`motion-needs-kernel`). In production the wiring throws, naming nothing you wrote; `./split`
wired there alone does not even throw: the text stays whole and nothing is printed. A page that uses directives too wires
their packs beside motion, each from its own entry:

<!-- recipe -->
```js
import { wireDirectives } from '@verajs/directives/core';
import { reactivity } from '@verajs/directives/reactivity';
import { expressions } from '@verajs/directives/expressions';
import { interactions } from '@verajs/directives/interactions';
import { motion } from '@verajs/motion';

document.body.innerHTML = `
  <h2 data-vd-motion="fade-up">Hello</h2>
  <button data-vd-state="{ n: 0 }" data-vd-on-click="{ n: n + 1 }"><b data-vd-text="n"></b></button>`;
wireDirectives([motion({ play: 0.6 }), expressions, reactivity, interactions]);

await new Promise((resolve) => setTimeout(resolve, 0));
document.querySelector('button').click();
await new Promise((resolve) => setTimeout(resolve, 0));
console.log(document.querySelector('h2').hasAttribute('data-vm-motion'), 'compiled');
console.log(document.querySelector('b').textContent, 'clicked');
```

`motion` is the lean host with its play-once, scroll and pointer drivers and the presets (`motionHost` from `./host`;
`intersection`, `scroll`, `pointer` and `presets`, each its own export too). Wired bare (`[motion]`) it takes the host's
defaults; called, the host's options. Wiring one of its parts beside `motion` connects nothing more: the kernel refuses the seam already held,
naming it in development (`kernel-seam-taken`). À la carte, the parts are wired one by one (see
[The lean host](#the-lean-host)). A
platform that generates motion CSS on a server, or emits first frames at build time, uses `./ssr` (or `./host-ssr`
for the lean host's elements).

| entry | size (min+gzip) | what |
| --- | --- | --- |
| `./ssr` | <!--size:motion-ssr.gzip.bytes-->18 783 B<!--/size:motion-ssr.gzip.bytes--> | `renderMotion(document)` — mark every in-scope element, emit one sheet per tree |
| `@verajs/motion` | <!--size:motion.gzip.bytes-->7 735 B<!--/size:motion.gzip.bytes--> | the whole motion bundle: `motion` wires the lean host, `./intersection`, `./scroll`, `./pointer` and `./presets` in one entry; no kernel, so a page wires it through `@verajs/directives/core` (or loads `./starter`, which carries the kernel) |
| `./host` | <!--size:motion-host.gzip.bytes-->3 787 B<!--/size:motion-host.gzip.bytes--> | the lean host for `@verajs/directives/core`: `data-vd-motion` compiled into content-named rules in each element's own root (see [The lean host](#the-lean-host)) |
| `./intersection` | <!--size:motion-intersection.gzip.bytes-->1 177 B<!--/size:motion-intersection.gzip.bytes--> | its play-once driver: plays an element as it scrolls into view, reverses it when it leaves through the bottom |
| `./kinetics` | <!--size:motion-kinetics.gzip.bytes-->25 966 B<!--/size:motion-kinetics.gzip.bytes--> | its scrub driver: `play: 'scroll'` elements run on the classic motion runtime (tiers, inertia, `pin`, `anchor` and ranges, `progress`, `stagger`, `when`, `run-once`, tick functions), regions by `data-vd-motion-group` |
| `./scroll` | <!--size:motion-scroll.gzip.bytes-->2 170 B<!--/size:motion-scroll.gzip.bytes--> | the small scrub driver: `play: 'scroll'` written as CSS on `view()` timelines, no script per frame (see `./scroll` below) |
| `./pointer` | <!--size:motion-pointer.gzip.bytes-->1 937 B<!--/size:motion-pointer.gzip.bytes--> | the small pointer scrub driver: `play: 'scroll'` with a `pointer` source (the pointer's position) seeks the element's keyframes, written as CSS and settled by `inertia` |
| `./tilt` | <!--size:motion-tilt.gzip.bytes-->911 B<!--/size:motion-tilt.gzip.bytes--> | the device's tilt as a pointer source (`tilt-x`, `tilt-y`) for `./pointer`, wired beside it in either order |
| `./paint` | <!--size:motion-paint.gzip.bytes-->452 B<!--/size:motion-paint.gzip.bytes--> | the paint vocabulary on scroll elements (colors, gradients and other paint-valued keys, blended by the browser), handed to the scroll driver's runtime |
| `./path` | <!--size:motion-path.gzip.bytes-->777 B<!--/size:motion-path.gzip.bytes--> | motion along a path on scroll elements (`offset-path` from a selector), handed to the scroll driver's runtime |
| `./sequence` | <!--size:motion-sequence.gzip.bytes-->4 682 B<!--/size:motion-sequence.gzip.bytes--> | an image sequence drawn by scroll on a canvas (`function: 'sequence'`, `sequence({ allowedOrigins })`), handed to the scroll driver's runtime |
| `./split` | <!--size:motion-split.gzip.bytes-->4 277 B<!--/size:motion-split.gzip.bytes--> | `data-vd-split="chars" \| "words" \| "lines"`: each piece is given the element's motion value (the container's stays as the template), with a hidden copy of the sentence for assistive tech and the original text back at teardown |
| `./host-ssr` | <!--size:motion-host-ssr.gzip.bytes-->6 427 B<!--/size:motion-host-ssr.gzip.bytes--> | the lean host on a server: `renderHostMotion(document, { wire })` serves every element the lean client plays; a page that wires `./kinetics` imports it from `./ssr` |
| `./presets` | <!--size:motion-presets.gzip.bytes-->490 B<!--/size:motion-presets.gzip.bytes--> | opt-in: named motions (`fade-up`, `zoom-in`, …) |
| `./springs` | <!--size:motion-springs.gzip.bytes-->389 B<!--/size:motion-springs.gzip.bytes--> | opt-in: `ease: 'spring(0.3)'`, sampled into a `linear()` curve |
| `./stagger` | <!--size:motion-stagger.gzip.bytes-->785 B<!--/size:motion-stagger.gzip.bytes--> | opt-in: a parent's `stagger: 10` delays each motion child by that percent of its `play`, in mirrored order on the way back (the last in leaves first) |
| `./keyframes` | <!--size:motion-keyframes.gzip.bytes-->6 637 B<!--/size:motion-keyframes.gzip.bytes--> | opt-in: played lists of three stops or more (`'0, -20, 0'`), and `loop`, as a CSS animation |
| `./tween` | <!--size:motion-tween.gzip.bytes-->1 082 B<!--/size:motion-tween.gzip.bytes--> | a number over time, for a counter, a canvas or a chart: no element, no kernel (see [A number over time](#a-number-over-time)) |
| `./playback` | <!--size:motion-playback.gzip.bytes-->909 B<!--/size:motion-playback.gzip.bytes--> | play, pause, reverse and seek an element's motion from script (see [Playing from script](#playing-from-script)) |
| `./starter` | <!--size:motion-starter.gzip.bytes-->9 463 B<!--/size:motion-starter.gzip.bytes--> | the reveal page in one file: the directives kernel and the whole motion bundle (`@verajs/motion`); the other packs wire into its kernel (see [One file for a reveal page](#one-file-for-a-reveal-page)) |
| `./starter-lite` | <!--size:motion-starter-lite.gzip.bytes-->6 798 B<!--/size:motion-starter-lite.gzip.bytes--> | the reveal page at its smallest: the directives kernel and `motionLite` (`./host`, `./intersection` and `./presets`), for a page that only reveals |

`./internal` also exists: the first-party seam Vera's own tools and tests read. It carries no stability promise — a
third-party embedder uses `./ssr` on the server and the lean host on the page.

## Opening and closing a panel

An element that is `hidden` isn't drawn, so nothing plays on its way out. Mark it open with an attribute instead, and let
`when` read that:

```html
<div class="panel" data-open data-vd-motion="{ play: 0.2, when: '[data-open]', keyframes: { 'translate-x': '-100%, 0%' } }">…</div>
```

```css
.panel:not([data-open]) { position: absolute; }  /* out of the layout at once; its parent is position: relative */
```

To close it, take `data-open` off and set `inert`, so nobody can tab into what is out of sight. To open it, do the reverse.
Pressed again halfway, it turns round from where it is.

## Playing from script

`playback(element)` drives a played element's motion, `./keyframes`' lists and loops included:

```js
import { playback } from '@verajs/motion/playback';

const card = playback(document.querySelector('.card'));
card.pause();
card.seek(0.5);              // half way, held there
card.rate = 2;
await card.play().finished;  // or card.reverse()
```

It controls the browser's own animations and creates none, so two calls for one element drive the one play. It answers
from the frame after the element's motion starts. `finished` settles when nothing is left to play or the element is gone,
and never rejects; **an endless loop has no end, so its `finished` waits until something stops the loop**. A finite loop
paused out of view waits too, until it has been seen again and has completed its count. Every call does
nothing, and `finished` settles at once, on an element with no motion and on a scroll or pointer scrub. An element kinetics
plays frame by frame (without `./keyframes`: several transform keys of three stops or more whose shapes differ, a list that ends where it began; with or without it: a `function`) is not controlled either, but
its `finished` waits for that play, except in another window's document, where it settles at once. Under reduced motion nothing plays and `finished` settles at once; `play` and `reverse` still
set the state the element shows once motion is allowed again. `rate` holds for what is playing and for what these calls start;
a play that scrolling starts later runs as written. Scrolling still plays an element as before: one you held goes back when it
leaves through the bottom, and plays again on its return unless it is a loop.

### A loop's pause button

Motion that starts by itself, lasts more than five seconds and sits beside other content
needs a way to pause, stop or hide it (WCAG 2.2.2); an endless loop always lasts longer. Reduced motion does not
cover it: that is a setting of the visitor's system, which they may not have made. A button with `./playback` is enough:

<!-- recipe -->
```js
import { wireDirectives } from '@verajs/directives/core';
import { motionHost } from '@verajs/motion/host';
import { intersection } from '@verajs/motion/intersection';
import { keyframes } from '@verajs/motion/keyframes';
import { playback } from '@verajs/motion/playback';

wireDirectives([motionHost, intersection, keyframes]);

document.body.insertAdjacentHTML('beforeend', `
  <div id="spinner" style="width: 2rem; height: 2rem; border: 2px dashed" data-vd-motion="{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { rotate: '0, 360' } }"></div>
  <button type="button" aria-pressed="false">Pause animation</button>`);

const spinner = document.querySelector('#spinner');
const button = document.querySelector('button');
button.addEventListener('click', () => {
  const paused = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(paused));
  if (paused) playback(spinner).pause();
  else playback(spinner).play();
});
```

**A loop you pause, or `seek`, stays held until you call `play()`.** One you pause before it has started comes into view
at its start, and waits. Scrolled out through the bottom it goes back to its
start and rests there when it returns; a `when` gate that closes and opens again, and reduced motion turned on and off, leave
it at its start too. Held at its start no run is under way, so `finished` settles at once; `play()` starts a new one.
`pause()` is for a loop that is on the screen: one paused before it has been seen, or that has left and come back, is at its
start, which may be invisible (`opacity` from 0). Called under reduced motion, `play()` lets the loop go, and it runs once motion is allowed again. A new `data-vd-motion` value starts afresh, not held.

## A number over time

`./tween` runs a number from one value to another, for what CSS cannot write: a counter's text, a canvas, a chart. It holds
no element and needs no kernel:

```js
import { tween } from '@verajs/motion/tween';

const stop = new AbortController();
const whole = await tween(0, 1280, {
  duration: 1.2,
  ease: 'ease-out',
  signal: stop.signal,
  onUpdate: (n) => { document.querySelector('#total').textContent = Math.round(n); },
});
```

`duration` is in seconds (0.6 when you leave it out), and `ease` takes the words a motion value's `ease` takes: any CSS
timing function, and `spring(0.3)` with nothing to wire. The promise answers `true` at the end and `false` when the signal
stopped it, and never rejects. Under reduced motion `onUpdate` is called once, with the end value; so is it on a server.

## One file for a reveal page

`./starter` is the kernel and the whole motion bundle, built as one file: a page that reveals elements as they scroll into
view, scrubs them by scroll or follows the pointer loads it alone, one request instead of two. It carries
`@verajs/directives/core`'s whole API (`wireDirectives`, `namespace`, `observe`, `deactivate`, `strict`, `trust`) beside
the root's (`motion`, `enableMotion`, `intersection`, `scroll`, `pointer`, `presets`):

```js
import { wireDirectives, motion } from '@verajs/motion/starter';
import { springs } from '@verajs/motion/springs';

wireDirectives([motion({ play: 0.6 }), springs]);
```

A page that only reveals loads `./starter-lite` instead: the kernel and `motionLite`, the lean host, the play-once driver
and the presets in one wire (`motionLite`, `enableMotion`, `intersection`, `presets`), with no scroll or pointer driver:

```js
import { wireDirectives, motionLite } from '@verajs/motion/starter-lite';

wireDirectives([motionLite({ play: 0.6 })]);
```

The kernel is inside it, so every other pack (`./springs`, `./stagger`, `./kinetics`, …) is wired through the starter's
`wireDirectives`; the packs carry no kernel of their own. Do not also load `@verajs/directives/core` on the same page:
that is a second kernel, which development builds name (`kernel-twice`).

## The lean host

`./host` is the play-once path on its own: it runs on the directives kernel (`@verajs/directives/core`), never contains
it, and moves nothing until a driver is wired beside it. A page that fades things in as they scroll into view loads the
kernel, the host and `./intersection`:

```js
import { wireDirectives } from '@verajs/directives/core';
import { motionHost } from '@verajs/motion/host';
import { intersection } from '@verajs/motion/intersection';

wireDirectives([motionHost({ play: 0.6 }), intersection]);
```

```html
<div data-vd-motion="{ keyframes: { opacity: '0, 1', 'translate-y': '40px, 0px' } }">…</div>
```

- **`motionHost({ play, allowUrls, allowPositioning })`** sets the page's default `play` (seconds), whether a value may
  load a URL, and whether it may position its element. Wired bare
  (`wireDirectives([motionHost, intersection])`), an element must name its own `play`.
- **The value** takes `keyframes`, `play`, `ease`, `run-once`, `will-change`, `when` and `perspective`. A key outside
  the vocabulary table passes through as real CSS (`color`, `--my-var`, …). A keyframe only kinetics can write is
  never written as CSS, in production too: paint's `shadow`, path's `path`, a band (`; [0-500]: …`) and a
  `{ frames, ease }` object. The element plays its other keys, development names each (`motion-needs-kinetics`), and
  with `./kinetics` wired the element is kinetics' whole. A position past 0–100% or one written twice
  (`motion-bad-position`, `motion-duplicate-position`) and an ease the engine cannot read (`motion-setting-easing`)
  are named in development, and both builds play the stops alike. A `play` that is no number from 0 to 3600 counts as
  not written, so the page's `play` is used, and development names it (`motion-setting-number`). A scroll driver's key (`pin`, `progress`, the
  inertia rates) on an element without `play: 'scroll'` is named in development (`motion-key-other-driver`) instead
  of read as an unknown key, and `inertia` beside `play` is named as `./kinetics` names it
  (`motion-play-with-inertia`); `scroll` and `anchor` are trigger lines, below.
- **A played element starts as its top enters the viewport**, and reverses when it goes back below that line;
  `scroll: '60%'` beside `play` moves the line to 60% down the viewport, and a preset plays at 85%, as with
  `./kinetics`. Any other trigger `./kinetics` reads (an exit line as a second half, `scroll: '70%, 20%'`, an
  alignment, an `anchor`) is its own, so the element is handed to it, which needs `./kinetics` wired.
- **A `when` selector is a state, not a trigger**: `when: '.open *'` plays the element when the selector starts matching
  and reverses it when it stops. A gate already matching when the page loads shows its played state without animating
  (a menu restored open does not animate open), and a change after load waits for the element to be seen once; from
  then on it plays where it is, and scrolling past it never replays it. With no script, a gate shows its played state
  whenever it matches.
  Inside something that goes from `display: none` to shown as the gate opens (a tab's panel), it plays the first time
  only, and after that is there in its played state at once. To play it each time, hide the panel with `visibility: hidden`
  instead, or leave `when` out: a plain play starts again each time its panel is shown.
- **Hover, press and focus are `when` states too**: `when: '.card:hover *'`, `':active'`, `':focus-visible'` run in CSS
  alone, forward on entering the state and back from wherever the element is on leaving it. On a
  screen where nothing hovers, `:hover` reads as never true, so a tap never leaves an element stuck, and a gate's other
  states (`'.card:hover *, .card:focus-visible *'`) still hold there. Put the state on a parent when the motion moves the
  element: one that slides out from under the pointer stops being hovered. On an element `./kinetics` drives, these
  states gate a plain play (a start and an end, no `run-once`); elsewhere they are refused by name (`motion-when-blind`).
- **Properties on different stops under one `ease`** each keep that curve exactly: every property becomes its own
  animation, and a transform splits into the independent `translate`, `rotate` and `scale` properties
  (`translate-y` on three stops beside `scale` on two). An element's own `transform` from the page's CSS then applies on
  top of the animated ones, where an animated `transform` would replace it. Properties that write one value together
  (two `filter` functions, `translate-x` beside `translate-y`, or a transform with skew, perspective, two rotations or
  `scale` beside `scale-x`/`scale-y`) can't split, so they run linear, and the curve they lost is reported
  (`motion-ease-misaligned`).
- **A played list a transition cannot pass through needs `./keyframes` or `./kinetics`**: one that ends where it began (`'0, -20, 0'`), three
  or more values with no leading number (colors), and two keys that write one property on different stops (`translate-y`
  beside `scale`). Either plays them as written (`./kinetics` needs `./paint` for a color, and leaves the element alone
  without it); with neither, development names each (`motion-needs-keyframes`).
- **A preset is also a key:** `{ preset: 'fade-up', keyframes: { opacity: '0% 0.5, 100% 1' } }` is the preset with
  what you wrote laid over it, keyframes property by property, so it compiles exactly as the value written out in full.
- **`play: 'scroll'` scrubs instead of playing**: `./scroll` plays it as CSS, `./pointer` when it has a `pointer`
  source, and **`./kinetics` adds the full motion runtime to them** (`wireDirectives([motionHost, scroll, kinetics])`, or
  `kinetics({ inertia, breakpoints, … })` for the page's own defaults). An element whose value names a key the CSS
  driver cannot play (`anchor`, `pin`, `inertia` and its per-property rates, `progress`, `stagger`, `when`, `run-once`,
  tick functions, a path), or a played value whose trigger the play driver cannot express (two `scroll` halves, an
  anchor, an alignment), is handed whole to kinetics, which parses it, delivers its rules in its own sheet
  (`data-vm-sheet="motion"`, beside the host's `"host"`) and drives it; every other element stays the CSS driver's.
  Tick functions (`function: 'name'`) are registered with this entry's own `wireFunctions`. Its `EVENTS` holds the names of
  the events it fires on an element, which bubble: `vd:motion:active` and `vd:motion:idle` as the element enters and leaves the
  update loop, which reaches past the viewport, so neither says it was seen; and `vd:motion:complete`, once, when a
  `run-once` motion has played through. A region of the page with
  its own axis, scroller or defaults is a `data-vd-motion-group` on a container. Kinetics' problems are reported once,
  in its own words. Wired in any order, wired later included: an element already playing on CSS moves to it. Kinetics
  wired with no scroll or pointer driver plays nothing, and development says which to wire
  (`motion-kinetics-without-driver`).
- **`./scroll` is the small scrub driver** (`wireDirectives([motionHost, scroll])`). The
  host compiles the element as it compiles a played one; the driver writes CSS only, one `@keyframes` per property run
  on `animation-timeline: view()`, so no script runs per frame. It paints what `./kinetics` paints over the element's own
  pass through the viewport or a `scroll` range in the same grammar (`'top 80%, bottom 20%'`, read by the same parser),
  `ease` included (a preset scrubs over that range: its 85% line is where a played preset starts), and follows the
  scroll at once: `./kinetics` eases each scrub toward the scroll position (its
  `inertia`, about half a second to arrive on a 60 Hz screen), so pick `./kinetics` for that glide. Reduced motion rests it
  at `hold`, or where `./kinetics` rests it with no script: centered when that point is the same at every element and
  viewport size, as it is for the default range, else the end. Without `./kinetics`, a key only kinetics plays is named
  in development (`motion-needs-kinetics`) and the element plays without it, except where its absence would move the
  element in the wrong place (`anchor`, `pin`, or a played value scrubbed): that element waits, named
  (`motion-held-for-kinetics`), and starts when kinetics is wired. Chromium, Firefox and WebKit all run view timelines;
  an engine without them shows the element's end, unmoving.
- **`./pointer` is the small pointer driver** (`wireDirectives([motionHost, pointer])`, beside `./scroll` or alone on a
  page whose scrubs all follow a pointer). A `play: 'scroll'` element with a `pointer` source has its keyframes seeked
  by the pointer: `x` and `y` across the window (or the `anchor`'s box, `'self'` or a selector), `distance` from its
  center, or a chain (`'x, tilt-x'`) whose first available source wins. `x`, `y` and `distance` need a fine hovering
  pointer (a mouse or a pen).
  Each property is one paused animation seeked by a registered `--vm-p`, written from one listener per scope, and
  `inertia` (seconds, default 0.1, as `./kinetics` reads it) settles each value toward its target in script, its frames
  stopping on arrival; `inertia: 0` follows at once. With no source available the element rests (`x`, `y` and the
  tilts centered, `distance` at the edge), as it does under reduced motion, with no listener. It follows a visitor who
  changes that setting while the page is open. Without `./kinetics`, a
  key only kinetics plays (`progress`, a `scroll` range, `when`, `run-once`, a stagger, `inertia-ease` and the
  per-property rates) is named in development (`motion-needs-kinetics`) and the element plays without it; `pin` holds
  it (`motion-held-for-kinetics`) until kinetics is wired.
- **`./tilt` adds the device's tilt** to `./pointer` (`wireDirectives([motionHost, pointer, tilt])`, in any order):
  `tilt-x` and `tilt-y` need a device that reports orientation and no fine hovering pointer, and read ±45° around the
  pose the device was in at its first reading, in the screen's frame (a phone held landscape swaps the axes), taken
  again when the page is shown or the screen turns; they rest centered. Without `./tilt` a chain skips its tilts for
  its next source, and a chain of tilts alone is held (development names it, `motion-setting-pointer`). `./kinetics`
  does not take the tilts. Safari sends orientation only after the page asks in a tap; the module never asks, so a
  page that wants tilt there asks itself (development names it, `motion-tilt-permission`):

  ```js
  button.addEventListener('click', () => DeviceOrientationEvent.requestPermission?.());
  ```
- **A value that can load a URL is refused** (`url()`, `image-set()`, `image()`, `cross-fade()`, `element()`, `src()`,
  and any backslash escape), checked on what you wrote and again on what the stylesheet serialized. Pass
  `allowUrls: true` only for markup that is yours: an attribute that fetches can report that a page was viewed.
- **The positioning keys are refused** (`position`, `z-index`, `inset` and its longhands, `top`, `right`, `bottom`,
  `left`, in any case), so a motion value cannot take its element out of the flow. `width`, `height` and `margin`
  pass, and `transform`, `translate` and `scale` stay, since they move what is painted, never the layout around it.
  This narrows what markup you don't control can do, but does not make it safe: `scale` and `translate` still paint
  an element over its neighbors (and take its clicks with it), so such markup belongs under `data-vd-untrusted` or
  strict mode. Pass `allowPositioning: true` only for markup that is yours.
- **Trust is the kernel's:** nothing on or under `data-vd-untrusted` animates, and the server passes (`renderHostMotion`,
  `renderMotion`) write nothing for it, across shadow roots. Strict mode with `trust()` applies as for
  every directive.
- **Reduced motion always wins**: nothing animates, and every element rests at one point of its animation. A played
  element rests at its end, an unmatched `when` gate at its start, and a scroll element where it would be with the element
  centered in the viewport (on a touch device too). `hold: 'start'`, `'end'` or a progress from 0 to 1 chooses the point
  instead (a played transition takes `'start'` or `'end'`). The server declares the rest in each element's rule
  wherever every geometry agrees on it, so the first paint already rests. `enableMotion()` lets an author see the animation on a machine set to reduce
  motion (scroll elements included, when `./kinetics` is wired), in development only; production carries none of it.
- **Opt-in modules,** wired in the same array: `presets` (`data-vd-motion="fade-up"`), `springs` and `stagger`.
  Without its module, a preset name, a spring or a `stagger` is refused by name in development.
- **`./keyframes` plays what a transition cannot**: a list that ends where it began (`'0, -20, 0'`), three colors, or two
  keys of one CSS property with stops of their own. Wire it in the same call as the host; every other element stays
  with the play driver. Without it such a list is named in development (`motion-needs-keyframes`). `./kinetics` plays
  these lists too; with both wired, `./keyframes` takes them, and leaves the settings only kinetics has to kinetics.

  ```js
  import { keyframes } from '@verajs/motion/keyframes';

  wireDirectives([motionHost({ play: 0.6 }), intersection, keyframes]);
  ```

  Lists of three stops or more run straight between their stops; an `ease` you write shapes each step. It also adds
  **`loop`**: a whole number or `'infinite'`, then `alternate` (every second pass backwards), then `gap` and the
  seconds to wait before each new pass (under `alternate`, at each turn):

  ```html
  <i data-vd-motion="{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { rotate: '0, 360' } }"></i>
  <i data-vd-motion="{ play: 0.8, loop: 'infinite alternate gap 0.5', keyframes: { translate-y: '0, -8' } }"></i>
  ```

  A loop starts where the play would, pauses while neither it nor its parent is on the screen (a `position: fixed` element
  never pauses), and plays back to its start when it leaves through the bottom. A `when` gate that closes puts it back at its start at once, with no way back. Under
  reduced motion it does not run: the element rests at its end, or at `hold: 'start'`. It is left out, and named, beside
  `run-once` or `play: 0`, on a scrub, and beside a setting only kinetics plays (`motion-loop-with`). Give a loop [a way to pause it](#a-loops-pause-button).
- **A stagger can be edited live**: changing a parent's `stagger`, or taking it away, starts its children again with the new
  offsets. A `stagger` added to a parent that had none reaches a child when that child next starts.
  With `./stagger` a child takes the next place when it first starts under a parent, and keeps it when it starts again there.
- **On a server,** pass the rendered page (a full document, as for `renderMotion` below) and the SAME array the page
  wires. `renderHostMotion` serves every element with the client's own names and rules, and the client adopts that
  sheet without writing a rule twice. Import it from `./host-ssr` for a lean page; a page that wires `./kinetics`
  imports it from `./ssr`, which serves kinetics' elements in the same call (from `./host-ssr` they are skipped, and the
  report names the import: `motion-ssr-kinetics-unwired`):

  ```js
  import { renderHostMotion } from '@verajs/motion/ssr';

  const wire = [motionHost({ play: 0.6 }), intersection, scroll, kinetics];
  renderHostMotion(document, { wire });
  ```

  A page with a Content Security Policy passes its nonce, `renderHostMotion(document, { wire, nonce })`, and every
  `<style>` the call writes carries it; without it a strict `style-src` blocks them, and the page has no motion state
  until its script runs. A nonce covers no `style` attribute: under such a policy a `./kinetics` stagger's offset (`--vm-so`,
  served inline) waits for the script, so those elements first paint unstaggered.

  `renderHostMotion` for a page; `renderMotion` only for its own options (`diagnostics`, `inline`), and never
  both on one document: the second call leaves what the first served and says so (`motion-ssr-served-twice`).
  The page paints each element's resting state before any script runs, and its played state where script never runs.
  It returns the problems it met, by code. `renderHostMotion` names its own (`motion-ssr-no-host` when the array
  holds no host, `motion-no-driver`) in every build, and a value's refusal in development only, as the client host does.
  A motion with a value, an `ease`, a `perspective` or a keyframe's key that would not stand as one CSS declaration is
  not served: it counts as skipped, development names the text (`motion-invalid-css`), and the client writes the motion
  as on a page no server rendered.

## The one number

Every animated element reduces to one number (its progress, 0→1) aimed at one of three
destinations: **generated CSS** (the default — a paused animation seeked by a custom property, so
the compositor does the work), a **custom property** the author names (`progress: '--p'`), or a
**registered JavaScript function** (`function: 'confetti'` — the escape hatch for canvas, WebGL,
text, audio; the attribute names a function and never contains one).

## First frames without JavaScript

`vera-motion-emit` (this package's bin) rewrites static HTML files so motion elements paint their
first frame from emitted CSS before any JavaScript loads — the same output `renderMotion`
produces on a live server. Any toolchain that ends in HTML files can run it as a build step.

`renderMotion(document, { wire })` takes the rendered page as a full document: parse the page
around vera SSR's output (a string) with `parsePage` from `@verajs/ssr`, pass that, and serve
`String(page)`; a page `parsePage` declines parses with jsdom instead. The server DOM's global
`document` is not the page and is refused (`motion-ssr-not-a-page`).

A text value (a color, a gradient, a shadow) and a `when` selector must close what they open and stay inside their own
declaration; one that does not is refused on both sides and named in `problems`. An unquoted `url(a.png)` in a text row
of your own vocabulary is refused too, as is a space before the quote: write `url("a.png")` (CSS reads strings and comments inside an unquoted one as
part of the address). Every `<` in an emitted rule is written
as a CSS escape, so a string that holds one is the same string to CSS and never markup to HTML.

### Seeing what the server refused

`renderMotion` returns `{ rendered, skipped, rules, problems }`. On a page that also hydrates, the
client reports its own refusals to the browser console — but an **SSR-only** page never runs that
scanner, so `problems` was the only copy, sitting in a server process while the person who wrote the
value looked at a browser.

So the pass also emits one inline `<script data-vm-diagnostics>` that logs every problem it found, one
line each in the format the client prints: `[vera] motion: server render — <sentence> (<code>)` from a
development build, `[vera] <code>: server render (<args>)` from a production one:

```js
renderMotion(document);                                 // NODE_ENV !== 'production'
renderMotion(document, { diagnostics: false });         // never
renderMotion(document, { diagnostics: true, nonce });   // staging, CSP page
```

A clean page emits nothing, so this costs zero bytes when there is nothing to say. **Pass `nonce` if
your page sets a CSP nonce** (the served sheets carry it too) — a strict `script-src` blocks the script silently, and a blocked
channel is indistinguishable from a page with no problems.

**Video scroll-scrub is a RECIPE on the tick door, measured, not a pack** (on `./kinetics`, whose `wireFunctions`
registers the tick; the measurement below stands) — but the recipe needs its gate. Writing `currentTime` per frame queues seeks the engine coalesces badly
(measured on a real 10s mp4: 181 writes painted 14 frames — under 5 visual fps); holding the
write while a seek is in flight paints every frame the pipeline can actually deliver (48 writes,
48 painted, 16 visual fps — 3.4× smoother from one condition):

```js
wireFunctions({ scrub: (el, p) => {
  const t = Math.min(1, Math.max(0, p));   // timeline positions are unclamped by design
  if (!el.seeking && el.duration) el.currentTime = t * el.duration;
} });
```
```html
<!-- sticky fullscreen scrub: a sticky element does not travel, so the RUNWAY is the scope -->
<div class="runway"><div class="stage">
  <video data-vd-motion="{ play: 'scroll', anchor: '.runway', scroll: 'top top, bottom bottom', function: 'scrub' }"
         muted preload="auto" src="…"></video>
</div></div>
```

**Fast-scrub smoothing, measured on the same file**: raw fast scrolling jumps the target
several seconds per painted frame (4 seeks, mean 2.5s apart — the choppiness). `inertia: 0.35`
composes — the chase sweeps THROUGH the intermediate times, and the seek pipeline follows
(39 seeks, mean 0.26s apart; ~10× finer from one setting). The remaining ceiling is the FILE:
seek speed is dominated by keyframe interval, so scrub-destined videos should be encoded
all-intra (`ffmpeg -g 1` — every frame seekable), which is how the trademark product pages do
it. `fastSeek(t)` trades exactness for throughput where supported; start with the gate + inertia.
**And one serving caveat that presents as total silence**: a server without Range support (many
dev static servers) makes Chrome report the video seekable `[0, 0]` — every `currentTime` write
snaps to 0 and the scrub does nothing, with no error anywhere. Fetch-to-blob makes seekability
the file's property instead of the server's.

**The buildless ladder** — first-frame options for a page with no build step at all, in order of
effort: (1) load the script at **body-end with a sync wire** — elements generate before first
paint in practice, and the residual risk is a slow-network flash; (2) opt into
**`data-vd-cloak`** on motion elements — a one-line CSS rule hides them until delivery marks
them, trading the flash for a fade-in; (3) accept the flash — a **cosmetic, by doctrine**: the
content is server-complete and readable throughout, which is what buildless-first promises. A
build step upgrades the page to `vera-motion-emit` (above) or the emit-at-build recipe, where
the first frame is in the HTML itself and the question disappears.

## Machine namespace

Everything this engine writes into a page uses the `vm` namespace — `data-vm-motion`,
`data-vm-native`, `data-vm-armed`, `data-vm-on`, `data-vm-sheet="motion"`, `data-vm-served` (on a root a server
pass marked: `<html>`, or a shadow root's host), `data-vm-pass="host"` (on the whole-page server pass's
kinetics sheet), the `--vm-*` variables
and `vm-<hash>` keyframes names. Authors write `data-vd-*`; if a name appears in an author's
code, it is not `vm`. See [Naming namespaces](https://github.com/vera-js/vera/blob/main/docs/ARCHITECTURE.md).
