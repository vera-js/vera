# @vera-hooks/anchor

`anchor`: a headless Vera hook. Private until launch.

- **What it writes, while open (measured):** the layer's inline `position`, `left`, `top`, `right`, `bottom`, `margin`, and the
  caps `max-height`, `max-width`, `min-width` and `min-height`. A page's own inline value for any of these is overridden
  while the layer is open, and `close()` and `release()` put back exactly what was there, priority included.
- **Two paths, one placement.** By default the hook measures. With `positioning: 'auto'` or `'css'`, where the engine
  has CSS anchor positioning (Chromium, Firefox and WebKit today), the layer and its target share a root, and the
  options ask for nothing CSS cannot do, the engine places the layer: the hook
  writes `position-anchor`, `position-area`, `position-try-fallbacks`, `inset: auto`, `margin` (the offset on the
  side facing the target) and, for `size: 'match'`, `anchor-size()`, and adds a name of its own to the target's
  `anchor-name` list, measuring nothing and listening to nothing while open; several layers on one target close in any order, each taking out only its own name. Elsewhere it measures. Where the two
  differ: **`padding` holds only when measured** (on the CSS path the viewport's edge is the limit); `squeeze`,
  `shift: false` and `flip: false` always measure; **`data-placement` is written only when measured** (nothing tells a script which
  fallback the engine took); and with both sides too small the engine keeps the preferred side, where the measured path
  takes the roomier one. A centered placement spans the whole side and is centered by `anchor-center`, so its
  fallback can fire. **`positioning` picks:** `'measured'` (the default) always measures. `'auto'` lets the engine
  place the layer, and measures that open instead where the engines would not land where the measured path does: a
  transform, `translate`, `scale`, `rotate`, `filter`, `backdrop-filter` or `perspective` on the target or any box
  above it in the flat tree, a slotted target's slot included (Firefox anchors to the untransformed box), or a target partly outside the viewport (Chromium and WebKit
  keep the layer on the target's edge, past the viewport), both read at `open()`. `'css'` always lets the engine place
  it, those two differences included. **Which to pick:** the measured path opens fastest and does nothing while open
  on a page that does not scroll or resize, but re-places the layer once a frame while it does. The CSS path opens
  slower (the engine's own layout, and for `'auto'` its checks) and does nothing while open. Pick `'auto'` for a layer
  that stays open over a page that scrolls or resizes.
- **The layer's own `max-height` and `max-width` still hold.** They are read at `open()`, and a squeeze only makes the
  layer smaller than they allow. A percentage is taken of the window when the layer is placed. **Limit:** one the engine
  leaves as a formula with a percentage in it (`calc(50% - 8px)`) holds too, but the place is worked out without it.

**A transform of the layer's own** (the scale it enters by): a popover or a modal dialog is placed as without it. Outside the top layer it is read as its
container's, so there put it on a child of the layer.
