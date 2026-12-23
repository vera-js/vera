# @verajs/motion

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
