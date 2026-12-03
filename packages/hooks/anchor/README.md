# @vera-hooks/anchor

`anchor`: a headless Vera hook. Private until launch.

- **What it writes, while open:** the layer's inline `position`, `left`, `top`, `right`, `bottom`, `margin`, and the
  caps `max-height`, `max-width`, `min-width` and `min-height`. A page's own inline value for any of these is overridden
  while the layer is open, and `close()` and `release()` put back exactly what was there, priority included.
- **The layer's own `max-height` and `max-width` still hold.** They are read at `open()`, and a squeeze only makes the
  layer smaller than they allow. A percentage is taken of the window when the layer is placed. **Limit:** one the engine
  leaves as a formula with a percentage in it (`calc(50% - 8px)`) holds too, but the place is worked out without it.

**A transform of the layer's own** (the scale it enters by): a popover or a modal dialog is placed as without it. Outside the top layer it is read as its
container's, so there put it on a child of the layer.
