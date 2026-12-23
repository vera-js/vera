# @vera-components/toolbar

## 0.1.1

### Patch Changes

- 1d7c415: A More button: write `<button type="button" data-vera-part="more" hidden>More</button>` last in a `<vera-toolbar>` and the toolbar stays one row, the controls that do not fit hidden where they stand and out of the Tab order and the arrow keys. A press shows them all, and another press or Escape closes it. Without the button the row wraps, as before.
- 69d478b: When the control Tab enters on is removed from the page, another takes its place: before, Tab could no longer enter the toolbar. A control added later is no Tab stop of its own.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
