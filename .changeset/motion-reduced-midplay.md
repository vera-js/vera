---
'@verajs/motion': patch
---

`./intersection`: reduced motion turned on while an element plays ends the play at once, as `./keyframes` and `./kinetics` do. Before, a play already under way ran on to its end. Under reduced motion an element that changes state no longer fires `transitionend`, since it has no transition at all.
