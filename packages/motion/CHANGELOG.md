# @verajs/motion

## 0.2.5

### Patch Changes

- 0174eaa: `stagger` gives its children their places, and their order on the way back, whatever the fields of a form around them are called. It no longer writes `--vm-sn` on the parent.

## 0.2.4

### Patch Changes

- 683d564: `@verajs/motion/starter` and `@verajs/motion/starter-lite` carry the directives' new walk: a form with a field named `children`, or a form named `host`, no longer stops the page's directives.

## 0.2.3

### Patch Changes

- cbd5d14: `renderHostMotion` serves a motion only where each declaration's name is a CSS property's and its value closes what it opens, and its `when` closes what it opens. Any other motion is left to the client whole: it counts as skipped, development names the text (`motion-invalid-css`, `motion-setting-selector`), and the element shows its own CSS until the script runs. A `when` whose string holds a brace (`[data-x="{"]`) is served; it threw.

## 0.2.2

### Patch Changes

- 7f9820c: `./scroll`: reduced motion turned on while the page is open rests a scrubbed element at its `hold`, or centered, as on a page opened under it. Before, it stood at a place that hung on how far it had been scrolled.
- f9127b8: `renderHostMotion` and `renderMotion` leave everything on or under `data-vd-untrusted` as it is, across shadow roots: no mark, no rule, and no place in `rendered`, `skipped` or `problems`.

## 0.2.1

### Patch Changes

- 9389615: `./pointer` and `./tilt` follow a visitor who changes reduced motion while the page is open: the elements go to their rest and nothing listens, and they move again once motion is allowed. Before, both read the setting once, when an element started. A pointer source of your own (the `motion-pointer-source` seam) is now started under reduced motion too, and has to follow the setting itself.
- c04dfc6: `./intersection`: reduced motion turned on while an element plays ends the play at once, as `./keyframes` and `./kinetics` do. Before, a play already under way ran on to its end. Under reduced motion an element that changes state no longer fires `transitionend`, since it has no transition at all.
- 42289cf: A `data-vd-split` element played with its pieces on the lean host, so its text faded twice over and moved twice as far. Now only the pieces move: the element's value is the template its pieces are given, not a motion of its own. This also changes a page that writes `data-vd-split` and does not wire `./split`, and an element whose text cannot be split (development names both): there the whole text played as one element, and now it stands still, shown, as it already did in `./keyframes` and `./kinetics`. Wire `./split`, or take the attribute off, to have it move.
- e8619ec: `./stagger`: a list whose items are put in one by one and then given their attribute starts at once. Each item was started twice and took two places in its group, so the whole list waited for as long as it is. An item whose value is written again, or that is taken out and put back under the same parent, keeps its place too.
- 14171bc: A `when` left open is refused and named.

## 0.2.0

### Minor Changes

- bbc377c: `@verajs/motion/keyframes`: played lists a transition cannot pass through (`'0, -20, 0'`, three colors, two keys of one property on
  stops of their own), and `loop`, as CSS animations. An entry of its own, so a page without it does not load it.
  
  With neither `./kinetics` nor `./keyframes` the list still runs first to last, and development says so
  (`motion-needs-keyframes`).
  
  What may break: on a page that already wires `./kinetics`, such a list now plays as written, where it ran straight from the first
  value to the last, and one of three or more colors stays still until `./paint` is wired too. Development names the module.

### Patch Changes

- 3ab6e07: Accepts `@verajs/directives` 0.3 as well as 0.2.
  
  The motion on npm until now takes 0.2 alone, so update the two together.
- bbc377c: A value whose stops line up except inside a width band keeps its motion: at that width it runs linear, and says so (`motion-ease-misaligned`). The
  whole value was refused. Development also names a keyframe value the browser cannot read (`motion-invalid-css`).
- bbc377c: A `when` gate takes hover, press and focus: `when: '.card:hover *'`, `':active'`, `':focus-visible'` play in CSS, forward on entering
  the state and back on leaving it. They were refused by name. Where nothing hovers, `:hover` reads as never true, so a tap leaves nothing
  stuck.
- 421df58: Development names an entry of motion wired without the kernel its README asks for (`motion-needs-kernel`): it threw a `TypeError` about a
  missing function, or, for `split`, was taken in silence.
- 15f1668: A list with a `stagger` of its own inside a staggered list no longer takes a place in the outer group: the outer items started one
  step late, or came back one step late, for an element that animates nothing. On the client and in the server pass.
- f8f7db6: Development names an option that `motion()`, `motionLite()`, `motionHost()`, `sequence()`, `tween()`, `renderMotion()` or `renderHostMotion()` does not have, and lists the ones it has; each was ignored in silence. `kinetics()` named one already, as `scroll()`'s and in production too: it now says its own name, in development only, as every other call does.
- 679f341: `motionHost`, `motionLite` and the server pass take a `play` from 0 to 3600 seconds, as `./kinetics` does. Any other value counts as
  not written, so the page's own `play` is used; it was written as it stood, and a negative one is no CSS, so the element had no
  motion at all. Development names it (`motion-setting-number`).
- bbc377c: Two entries for motion from script. `@verajs/motion/playback`: `playback(element)` plays, pauses, reverses and seeks an element's
  motion, sets its rate, and tells when it has `finished`. `@verajs/motion/tween`: `tween(from, to, { duration, ease, signal, onUpdate })`
  runs a number over time, for a counter, a canvas or a chart.
- bbc377c: `renderMotion` and `renderHostMotion` take a page `parsePage` from `@verajs/ssr` parsed, so a server needs no jsdom. The page's CSP
  `nonce` is on every `<style>` they write (`renderHostMotion` takes the option too): a strict `style-src` blocked the served sheets, and
  the first paint had no motion. An element that could not be served is named with its reason, not only counted.
- bbc377c: A parent's `stagger` can be edited live: changing it, or taking it away, starts its children again with the new offsets. They kept the
  old ones.
