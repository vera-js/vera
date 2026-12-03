# @vera-hooks/sortable

Items of a list put in order by their user: by drag, by keys, by a press on a handle and then on a place, and by "earlier"
and "later" buttons. Headless: no element, no styles, no words. Private until launch.

```js
import { sortable } from '@vera-hooks/sortable';
```

- **`sortable(host, options)`** serves the host's list and returns the release. The list is a `<ul>` or `<ol>`, its items its
  `<li>` children, its controls `<button>`s marked `data-vera-part="handle"`, `"earlier"` or `"later"`.
- **`mark`**: the attribute the component writes on its host. A control in another such host inside this one is that one's.
- **`list()`**: the list now, or null.
- **`say(message, item, control, place, count)`**: `message` is `lifted`, `moved`, `dropped` or `canceled`; `place` is from 0,
  among the items that are shown. The component finds the words and announces them.
- **`before(change)`** answers false where the page moves its own data, and **`after(change)`** follows a change made here:
  `{ item, from, to, reason }`. **`flat()`**, development only: the items stand side by side, which a drag does not follow.

While an item is held the host has `data-vera-sorting` (`pointer` or `keyboard`) and the item `data-vera-lifted`. The component's
sheet brings what a drag needs: `touch-action: none` on the handle, and the lifted item above the others. The document
changes once, at the end, by `moveBefore` where the engine has it.

It imports nothing from `@verajs/core`.
