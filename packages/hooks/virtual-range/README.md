# @vera-hooks/virtual-range

Which rows of a long list to render, as arithmetic over their sizes. It touches no page: a list, a table, a tree or a row that runs
sideways feeds it numbers and renders what it answers. Private until launch.

```js
import { createVirtualRange } from '@vera-hooks/virtual-range';

const rows = createVirtualRange({ count: 100000, estimate: 40 });
rows.measure(3, 72);
rows.range({ top: 4000, height: 600, travel: 1 }); // { start, end }, end is one past the last
```

- **`count`, `estimate`, `overscan`** (4): a row nobody has measured has the estimate's size; `overscan` rows more are rendered at each side
  of what is seen, half as many on the side the scrolling leaves (`travel: 1` or `-1`).
- **`measure(index, size)`** answers by how much the size differs from what was taken for it, which is what moves the rows after it. Measure
  from a row's top to the next row's top, so margins and gaps are in it. A size of 0 (not laid out) changes nothing.
- **`splice(at, removed, added)`**: rows went and came; the others keep their sizes.
- **`offsetOf(index)`**, **`indexAt(offset)`**, **`total()`**, **`count`**.

A measure, an offset and an index each cost the logarithm of the count; a splice is one pass over it. Sizes may be fractions.

It imports nothing from `@verajs/core`.
