# Benchmarks

## Install first

The competing frameworks live here, not in the root `package.json`, so a root `npm ci` does not
pull ten frameworks in for contributors or for CI:

```bash
cd bench && npm install
```

`bench/` is deliberately **not** a workspace member. Run the harnesses from the repository root as
shown below — they resolve `@verajs/*` from the built `dist`, and the competitors from
`bench/node_modules`.

Four harnesses:

| | What it measures |
| --- | --- |
| `reactivity.mjs` | the store's read/write cost, against itself over time |
| `ssr-scan.mjs` | `@verajs/ssr` render speed against any git ref, cold and steady |
| `size.mjs` | bundle size against seven competing frameworks |
| `dom/` | the js-framework-benchmark DOM workload, in a real browser |

## Reactivity

```bash
npm run build          # benchmarks measure the SHIPPED bundle, not source
node bench/reactivity.mjs
node bench/reactivity.mjs --compare bench/baseline.json    # before/after a change
node bench/reactivity.mjs --baseline bench/baseline.json   # re-record the reference
```

`baseline.json` is the committed reference. Per `docs/CODE-PRINCIPLES.md` #4, anything touching a
hot path states before/after numbers — `--compare` produces them.

## SSR, before and after

```bash
npm run build
node bench/ssr-scan.mjs --compare 46060d3                       # the published SSR performance table
node bench/ssr-scan.mjs --compare HEAD~1 --only content,compile   # a change against its parent
```

Builds `@verajs/ssr` from the ref into `bench/.cache/` (gitignored, inside the tree so it resolves the same
`@verajs/core`), then runs each workload in a fresh process per round — the ref, HEAD, and a byte-identical copy of
HEAD as the A/A control, in a seeded shuffled order. Every process reports **two** numbers: the total of its first
calls from cold, and the time per call after a long warm-up. **Never one window after a fixed warm-up**: that measures
when V8 tiers the code up as much as how fast it is, and it once reported a change 28% slower that was faster on both
counts. It waits for Spotlight to stay under 10% for 30 seconds before the first timed process (a build, and the
copies it makes, wake the indexer), prints the load it saw, and still flags any row whose A/A gap is past 2% — the
machine was busy; let it settle and run again.

## Reading the results

**The tracked/untracked split is the important one.** `addCallback` returns early when no hook is on
the queue, so reads *outside* a hook skip dependency registration entirely. Only the **tracked**
rows describe what happens inside a real render.

`tracked + insert` wires a passthrough `'store'` insert that wraps core's `get`. The insert is
consulted once per type of value, so what that row adds is one call through the composed trap per read.

## Size

```bash
cd bench && npm install && cd ..     # once
npm run build && node bench/size.mjs
node bench/size.mjs --snapshot       # refresh bench/size-snapshot.json, which the docs generate from
```

`size-snapshot.json` is committed so `scripts/sync-size-claims.mjs` can regenerate the published
comparative table without the ten frameworks installed. CI cannot rebuild it, but it does check that
the snapshot still describes the current `dist` — so a build that moves bytes fails until the
snapshot is refreshed.

Bundles a minimal but **working** reactive counter per framework with esbuild (minified,
`NODE_ENV=production`, tree-shaken) and gzips it. Gzipping a raw `dist` file instead would ignore
tree-shaking, and would hide that some libraries need two packages to render anything.

## DOM

```bash
node bench/dom/build.mjs                       # writes bench/dom/bundle.js
npx http-server bench/dom -p 8080 -s           # or any static server
open http://localhost:8080/                    # then press Run
```

`bench/dom/index.html` is the page; `bundle.js` is generated and gitignored, so build before
serving. Results are also left on `window.__RESULTS__` and printed to the console as JSON, which is
how a script can drive it.

Must run in a **real browser** — jsdom does no layout or paint, so its timings are meaningless for
this. Each operation is timed through to paint (`requestAnimationFrame` plus a macrotask), because a
framework that returns quickly while deferring its DOM work has not done the job faster. React is
driven with `flushSync` so its work lands inside the measurement.

All four implementations are verified to emit **identical markup** from one seeded generator across
create / select / update / swap / remove / clear. If they diverge, the comparison is invalid.

## Components against the component libraries

```bash
cd bench && npm install
node components/race.mjs field auto chromium   # or checkbox, tree; firefox, webkit; VERA_ROOT=<checkout> to race another build
```

One harness, one race per component. The **field** race mounts 300 form fields (a label, an email input, a hint) in
each arm: Vera's `<vera-field>` around a `<vera-input>`, Vera's field around a plain input, MUI's `TextField`, Chakra's
`Field` with `Input`, Shoelace's `<sl-input>`, and hand-written HTML with no script or look as the floor. The
**checkbox** race mounts 200 labeled checkboxes: `<vera-checkbox>`, MUI's `Checkbox` in a `FormControlLabel`,
Chakra's `Checkbox`, Shoelace's `<sl-checkbox>`, and the floor. The **switch** race mounts 200 labeled switches
named "Wi-Fi": `<vera-switch>` (its own package, `@vera-components/switch`, which loads alone), MUI's `Switch` and
Chakra's `Switch` with `role="switch"` on their inputs, Shoelace's `<sl-switch>`, the empty element, and the floor, a
plain checkbox with `role="switch"`. The **tree** race mounts 50 file trees of 17 items
(three folders of four files, then two files), every folder open: `<vera-tree>` around the author's nested list,
Chakra's `TreeView`, Shoelace's `<sl-tree>`, and the same list with its roles written by hand as the floor (the
platform has no tree); MUI's tree is a separate package, `@mui/x-tree-view`, not installed here. The **date-picker**
race mounts 200 labeled date fields, each closed: `<vera-date-picker>` around the author's `<input type="date">`
(its button and its closed popover; the calendar is made at the first opening, so none is timed), react-aria's
`DatePicker` and Chakra's `DatePicker` in their documented compositions (a label, the field, a trigger, and a day
calendar in a popover), the empty element, and the floor. Its control counts one field per picker: the author's date
input inside its label, Chakra's input part, react-aria's segmented field; the label matters because react-aria also
renders a hidden date input of its own for forms, which a bare `input[type="date"]` counted as a second field. MUI's
picker is in `@mui/x-date-pickers`, not installed here, and Shoelace has none. The **menu** race places 300 closed action menus, each a
trigger button and four items in a popover as the menu's README writes one, beside the empty element and the floor; it
has no rivals yet, so it runs with `VERA_RACE_VERA_ONLY=1`. The **popover-open** and **tooltip-open** races
open 200 popovers (by their buttons) and 400 tooltips (by keyboard focus) once each a sample; these packages have no
element, so bar (a) reads them against the floor, the same markup opened by the platform with no Vera script. The time runs from the mount to the library's own
"done" (React's first commit by `flushSync`, Shoelace's `updateComplete`, Vera's `flush()`) plus one forced layout,
each sample in a fresh page that has settled first (two frames and 100 ms: an arm whose script runs inline would
otherwise start before the page's first render and read about 3x cheap) and then spun busy for 100 ms (`RAMP_MS`: on
an Apple Silicon laptop, an idle before a cold window makes it time a slowed core), the arms in a balanced order
(`bench/order.mjs`: rounds of one page per arm, every arm in every position and after every other equally often, from
a seed the run prints; samples per arm a whole number of blocks, `auto` the smallest at or above 15), in a
real headed browser. Every page is cross-origin isolated (COOP and COEP, with Firefox's timer coarsening off), so
Firefox and WebKit time with a fine clock rather than whole milliseconds; a sample whose page is not isolated fails the
control. Every sample must hold N controls with the race's role and accessible name, or the run reports the arm as
failed: an arm that rendered nothing cannot read as fast. Each Vera arm must also hold N of the marks its setup writes
(`data-vera-field`, `data-vera-input`, `data-vera-checkbox`): the plain inputs inside their labels hold the role and
name with no script at all, so without it an arm whose script never ran read as the fastest. And the clock must have
seen the work: in the same task as the timer's stop, with nothing able to run in between, every sample counts the
controls already rendered, through every shadow root, so a library that renders in a later frame fails rather than
reading fast (with Vera's mount deferred to a timer, that count read 0 of 200). A race whose control is a container
also counts what it holds: every tree page must hold all 850 tree items, so an arm that rendered an empty tree fails
(asked for one more, every arm failed by name). A failed control makes the run's verdict VOID; the harness prints it
and still exits 0, so read the verdict, not the exit code.

A race with an empty Vera element (the component's declared attributes, a setup that does nothing) also reads **bar
(a)**: the Vera arm's time minus the empty element's is at most 10% of the empty element's own. Where the component
draws a look, the floor and the empty element draw it too: at start, one instance of the component is mounted from the
raced build, and the sheets it adopted and its markup become the floor (no script but the sheet's adoption) and the
empty element, so a component's look is not counted as its setup cost, while against another library our styles still
count. The `LOOK:` line names what was captured, or why a race keeps its floor (no empty element, a race that times
its own mount, or a look in each element's shadow root, which static HTML cannot hold). Its controls void the run when
the floor or the empty element draws differently from the component (every element's and its `::before`/`::after`'s
computed style, every animation read at its start and at half its duration), or matches the look's rules on a
different number of elements. The floor and empty element without the look run beside, as `(bare)`, with their own
reading under each bar (a) line. Under `VERA_RACE_CANDIDATE`, the candidate's instance is read the same way (`LOOK
cand:`), and a candidate that draws differently from the base reads `VOID` on its `CAND` lines: a cut that drops part
of the look saves the look's own work, which the floor and the empty element pay on both sides, not the component's.
A race may name, in `candLookAllows`, the computed properties a known change moves without changing what is drawn: a
write deferred from setup to first use leaves its value unset when the element is created. The candidate is then
compared without exactly those properties, anything else still voids it, and each one listed prints as `allowed,
differs` or `allowed, unchanged`, so an entry that no longer matches a real change shows. A race lists only properties
such a change moves, each with its reason beside it; the date-picker race lists the input's `anchor-name`, the
popover's `--_vera-date-picker-anchor` and its `position-anchor`, which a picker writes at its first opening.

Measured 2026-12-12 with the harness as it is (the busy spin, cross-origin isolated pages), Windows 11, Playwright's
engines headed, 16 settled pages per arm for the fields and 18 for the checkboxes, every control held, medians in ms
(React 19.2.8, MUI 9.6.0, Chakra 3.38.0, Shoelace 2.20.1). Firefox's column waits 2 s after load before each page is
timed, Chromium's and WebKit's 100 ms: on Windows, Firefox finishes work for up to 2 s after loading a page that
imports ES modules, and a shorter wait times that work along with the mount. The Firefox column was taken about an
hour before the other two. Playwright's WebKit on Windows is not Safari's engine build.

| 300 fields | Chromium 159 | Firefox 159 | WebKit 27.2 |
| --- | --- | --- | --- |
| HTML, no script (floor) | 17.72 | 10.70 | 12.70 |
| Vera field, plain input | 24.37 | 21.12 | 23.84 |
| Vera field + Vera input | 31.82 | 31.89 | 34.64 |
| Shoelace `sl-input` | 66.09 | 59.18 | 70.46 |
| MUI `TextField` | 109.75 | 113.64 | 127.22 |
| Chakra `Field` | 127.53 | 120.68 | 132.72 |

| 200 checkboxes | Chromium 159 | Firefox 159 | WebKit 27.2 |
| --- | --- | --- | --- |
| HTML, no script (floor) | 8.52 | 3.06 | 4.62 |
| Vera `vera-checkbox` | 12.87 | 10.09 | 11.94 |
| Shoelace `sl-checkbox` | 32.54 | 37.98 | 36.18 |
| MUI `Checkbox` | 68.74 | 76.05 | 75.16 |
| Chakra `Checkbox` | 118.18 | 126.65 | 139.45 |

The 2026-11-26 tables these replace were taken before the busy spin and the isolation, on whole milliseconds in
Firefox and WebKit, and with Firefox timed 100 ms after load; their Firefox column read 59 ms for the Vera field and
25 ms for the checkbox.

Measured 2026-12-01 with the harness as it is (the busy spin, cross-origin isolated pages, so every engine times to
a fraction of a millisecond), Windows 11, Playwright's engines, 40 settled pages per arm, every control held, medians
in ms (Chakra 3.38.0, Shoelace 2.20.1), taken on the bytes that landed (the tree bundles cmp-identical to the ones
raced). A second, byte-identical Vera arm read 42.28, 33.89 and 48.57: the noise between two runs of the same bytes.

| 50 trees of 17 items | Chromium 159 | Firefox 159 | WebKit 27.2 |
| --- | --- | --- | --- |
| HTML, roles by hand (floor) | 30.09 | 17.82 | 30.52 |
| Vera `vera-tree` | 41.23 | 33.94 | 47.18 |
| Shoelace `sl-tree` | 169.11 | 254.49 | 195.74 |
| Chakra `TreeView` | 206.98 | 300.68 | 277.18 |

The Firefox column was timed 100 ms after load, inside the work Firefox finishes for up to 2 s after loading a page
that imports ES modules (the field tables above). Two re-reads with a 2 s wait (2026-12-12, 42 pages per arm) read
Vera's tree at about 22 ms median (22.14 and 21.92; Shoelace 180.03 and 164.91, Chakra 208.07 and 197.35), but
neither met its steadiness check, a slowest page within 3 times the fastest for the floor and every Vera arm, so the
column above stands until one does.

The first run of this table read Vera's tree at 129.42 ms on Firefox, 7.6x the floor: its chevron was the character
U+25B8 in generated content, and Firefox paid a font fallback for each of the 150. Drawn as a clipped shape instead,
it reads 33.58.

## Caveats

Runs under jsdom on V8. Proxy, allocation and Map costs are representative of a browser; layout and
paint are not modeled. A browser-based comparison against Lit, Solid and Van.js is still needed
before publishing any performance claim.


## `ssr.mjs` — server rendering throughput

Rotated rounds, fastest-of-7 with medians, two fixtures (small component, 100-row table).
Contenders: the vera-native pipeline (the only row rendering a real component — element + store +
hooks + declarative shadow DOM), vera's serializer alone (the symmetrical comparison), react-dom/
server, vue/server-renderer (compiled path), @lit-labs/ssr (bare templates). 2026-08-21 numbers:
on the 100-row table vera's serializer is fastest outright (73 µs, ahead of Vue's compiled 97 µs);
the full component pipeline (104 µs) stays within 9% of Vue while lit (516 µs) and React (807 µs)
trail 5–8x. Small-fixture flattening favors lit's tuned statics path; the list-heavy shape is the
one real pages have. Server throughput only — hydration excluded for everyone alike.
