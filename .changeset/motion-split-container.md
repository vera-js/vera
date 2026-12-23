---
'@verajs/motion': patch
---

A `data-vd-split` element played with its pieces on the lean host, so its text faded twice over and moved twice as far. Now only the pieces move: the element's value is the template its pieces are given, not a motion of its own. This also changes a page that writes `data-vd-split` and does not wire `./split`, and an element whose text cannot be split (development names both): there the whole text played as one element, and now it stands still, shown, as it already did in `./keyframes` and `./kinetics`. Wire `./split`, or take the attribute off, to have it move.
