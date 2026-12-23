---
'@verajs/motion': patch
---

`@verajs/motion/keyframes`: played lists a transition cannot pass through (`'0, -20, 0'`, three colors, two keys of one property on
stops of their own), and `loop`, as CSS animations. An entry of its own, so a page without it does not load it.

With neither `./kinetics` nor `./keyframes` the list still runs first to last, and development says so
(`motion-needs-keyframes`).

What may break: on a page that already wires `./kinetics`, such a list now plays as written, where it ran straight from the first
value to the last, and one of three or more colors stays still until `./paint` is wired too. Development names the module.
