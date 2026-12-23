# @vera-components/transfer-list

## 0.1.1

### Patch Changes

- 68a7294: `max="3"` limits how many can be chosen: at the limit the other checkboxes are `aria-disabled`, a press on one says why, and a note of yours marked `data-vera-part="limit"` shows. An `<input type="search" data-vera-part="search-chosen">` searches the chosen: what it hides keeps its place and is still submitted. A form reset that empties a search now shows every row again.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
