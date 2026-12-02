---
'@verajs/core': patch
'@verajs/styles': patch
---

A component moved in one step into another shadow root, or out of one, keeps its look. Its light-DOM styles (and the sheets Vera's own components adopt) stayed with the first root, so the moved component was drawn unstyled. No effect re-runs and nothing is set up again. The same holds for a component paused by `persist` and put back in another root.
