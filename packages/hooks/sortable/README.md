# @vera-hooks/sortable

Items of a list, or of several lists, put in order by their user: by drag, by keys, by a press on a handle and then on a place, and by "earlier"
and "later" buttons. Headless: no element, no styles, no words. Private until launch.

```js
import { sortable } from '@vera-hooks/sortable';
```

- **`sortable(host, options)`** serves the host's lists and returns the release. Each is a `<ul>` or `<ol>`, its items its
  `<li>` children (one marked `data-vera-part="empty"` is no item), its controls `<button>`s marked `data-vera-part="handle"`, `"earlier"` or `"later"`.
  The host has `data-vera-sortable` while it is served: a control in another served host inside this one is that one's.
- **`lists()`**: the lists now, in the order Left and Right cross them (with one list those keys are not used).
  **`takes(list)`**, optional, answers false for a list that takes nothing from another.
- **`say(message, item, control, place, count, list)`**: `message` is `lifted`, `moved`, `dropped`, `canceled` or `refused` (let go
  over a list that takes nothing: `list` is that one, and the place is the one it went back to); `place` is from 0, among the
  items shown in `list`. The component finds the words and announces them.
- **`before(change)`** answers false where the page moves its own data, and **`after(change)`** follows a change made here:
  `{ item, from: { list, index }, to: { list, index }, reason }`. **`flat()`**, development only: the items stand side by side, which a drag does not follow.

While an item is held the host has `data-vera-sorting` (`pointer` or `keyboard`), the item `data-vera-lifted` and its handle `aria-pressed="true"`, so a screen reader hears the state on the handle itself; the handle's own value comes back at the end. The component's
sheet brings what a drag needs: `touch-action: none` on the handle, the lifted item above the others, and `overflow-anchor: none` on the host and all in it while an item is held. The document
changes once, at the end, by `moveBefore` where the engine has it.

Where the page cancels and its framework makes the item anew, the item with the same `id` is taken for it: it is named in
what is said, and gets focus back.

It imports nothing from `@verajs/core`.
