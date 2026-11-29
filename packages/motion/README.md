# @verajs/motion

The motion engine: a compiler from one attribute grammar (`data-vd-motion`) to generated CSS, a
server renderer, and a per-frame timeline driver. **Engine-independent by design** — it imports
nothing from `@verajs/directives`; the directives package wires it as its motion pack
(`@verajs/directives/motion`), and any other embedder consumes the same lean entries the same way.
A **PHP twin implements the identical spec** — `docs/motion-spec/` in this repository is the shared
contract, fixtures included, and both sides run them. That twin currently ships **inside the omni
plugin** rather than as a package of its own; a standalone `verajs/motion` on Packagist is the
intended adoption end state and is **under review**, not a committed plan. (This paragraph previously
described that package as existing. It does not: Packagist returns 404 for `verajs/motion`, and there
is no `Vera\Motion` namespace.)

On a vera page you almost never install this package directly: wire
`@verajs/directives/motion` and the engine arrives inside the pack. This package is the
**embedder surface** — for platforms that generate motion CSS server-side, drive timelines from
their own runtime, or emit first frames at build time.

| entry | size (min+gzip) | what |
| --- | --- | --- |
| `@verajs/motion` / `./core` | <!--size:motion.gzip.bytes-->12 996 B<!--/size:motion.gzip.bytes--> | compiler + writer: parse the attribute, generate the CSS, name it deterministically |
| `./ssr` | <!--size:motion-ssr.gzip.bytes-->12 876 B<!--/size:motion-ssr.gzip.bytes--> | `renderMotion(document)` — mark every in-scope element, emit one sheet per tree |
| `./client` | <!--size:motion-client.gzip.bytes-->3 401 B<!--/size:motion-client.gzip.bytes--> | the reader: delivery, drive and registered functions, **no compiler** — the front-end cost when a server generated everything |

`./internal` also exists: the first-party seam the directives pack wires. It carries no stability
promise beyond the two first parties — a third-party embedder belongs on `./core`.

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

`renderMotion(document, { wire })` takes the rendered page as a full document: parse vera SSR's
output (a string) with jsdom and pass that. The server DOM's global `document` is not the page and
is refused (`motion-ssr-not-a-page`).

### Seeing what the server refused

`renderMotion` returns `{ rendered, skipped, rules, problems }`. On a page that also hydrates, the
client reports its own refusals to the browser console — but an **SSR-only** page never runs that
scanner, so `problems` was the only copy, sitting in a server process while the person who wrote the
value looked at a browser.

So the pass also emits one inline `<script data-vm-diagnostics>` that logs every problem it found, one
line each in the format the client prints: `[vera] motion: server render — <sentence> (<code>)` from a
development build, `[vera] <code>: server render (<args>)` from a production one:

```js
renderMotion(document, { wire: [motion, presets] });            // NODE_ENV !== 'production'
renderMotion(document, { wire: [...], diagnostics: false });    // never
renderMotion(document, { wire: [...], diagnostics: true, nonce });  // staging, CSP page
```

A clean page emits nothing, so this costs zero bytes when there is nothing to say. **Pass `nonce` if
your page sets a CSP nonce** — a strict `script-src` blocks the script silently, and a blocked
channel is indistinguishable from a page with no problems.

**Video scroll-scrub is a RECIPE on the tick door, measured, not a pack** — but the recipe
needs its gate. Writing `currentTime` per frame queues seeks the engine coalesces badly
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
  <video data-vd-motion="{ anchor: '.runway', scroll: 'top top, bottom bottom', function: 'scrub' }"
         muted preload="auto" src="…"></video>
</div></div>
```

Live: `examples/directives/scrub-lab.html`.

**Fast-scrub smoothing, measured on the lab's own file**: raw fast scrolling jumps the target
several seconds per painted frame (4 seeks, mean 2.5s apart — the choppiness). `inertia: 0.35`
composes — the chase sweeps THROUGH the intermediate times, and the seek pipeline follows
(39 seeks, mean 0.26s apart; ~10× finer from one setting). The remaining ceiling is the FILE:
seek speed is dominated by keyframe interval, so scrub-destined videos should be encoded
all-intra (`ffmpeg -g 1` — every frame seekable), which is how the trademark product pages do
it. `fastSeek(t)` trades exactness for throughput where supported; start with the gate + inertia.
**And one serving caveat that presents as total silence**: a server without Range support (many
dev static servers) makes Chrome report the video seekable `[0, 0]` — every `currentTime` write
snaps to 0 and the scrub does nothing, with no error anywhere. Fetch-to-blob makes seekability
the file's property instead of the server's; the lab does exactly that.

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
`data-vm-native`, `data-vm-armed`, `data-vm-on`, `data-vm-sheet="motion"`, the `--vm-*` variables
and `vm-<hash>` keyframes names. Authors write `data-vd-*`; if a name appears in an author's
code, it is not `vm`. See `docs/ARCHITECTURE.md` § Naming namespaces.
