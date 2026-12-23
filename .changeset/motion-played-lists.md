---
'@verajs/motion': patch
---

`@verajs/motion/keyframes`: played lists a transition cannot pass through (`'0, -20, 0'`, three colors, two keys of one property on
stops of their own), and `loop`, as CSS animations. An entry of its own, so a page without it does not load it.

**A page that already wires `./kinetics` changes:** kinetics now plays such a list as written, where the host ran straight from the
first value to the last. **A list of three or more colors then needs `./paint` wired too: without it the element is left alone.**
Development names the module. With neither `./kinetics` nor `./keyframes` the list still runs first to last, and development says so
(`motion-needs-keyframes`).
