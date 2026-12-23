# @vera-components/repeater

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 877ebc6: Folding a row: a `<button type="button" data-vera-part="fold" hidden>` in a row shows and hides what you mark `data-vera-part="body"`. A folded row opens by itself when a field in it is invalid and when find-in-page finds its text. `focus-on="field"` passes over a field that is hidden.
- 0edee22: A `name` given as a property, as JSX gives it, counts the names of the fields. They kept the index they were written with, so rows were sent over each other.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
