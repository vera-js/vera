# @vera-components/range

## 0.1.1

### Patch Changes

- 6319472: Two thumbs: write two `<input type="range">` in a `<vera-range>`, the low end first, and they are drawn on one track with the fill between them. Each stays its own control, with its own name and label; neither passes the other, a press on the track moves the nearer, and the value part shows both ("20–80"). The development warning `range-one-input` is gone: a third slider is `range-third-input`, and two with different limits `range-two-scales`.
