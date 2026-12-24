---
'@vera-components/button': patch
---

A button in a row too narrow for it keeps its icon and its words: it had a least width, and any least width lets a flex row squeeze a button under its content, so the icon went to nothing and the words ran into the next button. It is at least 24 CSS px wide by its padding now, which is 11px where it was less, in text under 12.6px. `shape="square"` and `"circle"` keep their size as before.
